import { json, options, withUser } from "@/lib/server/app-api";
import { calendarOf } from "@/lib/server/agenda";
import { lessonCard } from "@/lib/server/app-cards";
import { teacherLessons } from "@/lib/server/lessons";
import { getTeacherRowByUser } from "@/lib/server/teachers";
import { dateKey, TIMEZONES, zonedParts } from "@/lib/time";

export const OPTIONS = options;

/** Agenda de l'enseignant : ses cours et ses heures ouvertes, dans l'heure de son lieu de vie. */
export const GET = withUser(async (user) => {
  if (user.role !== "enseignant") return json({ error: "Réservé aux enseignants." }, 403);
  const row = await getTeacherRowByUser(user.id);
  if (!row) return json({ profile: false });
  const lessons = await teacherLessons(user.id);
  return json({
    profile: true,
    place: TIMEZONES.find((t) => t.value === row.timezone)?.label ?? row.timezone,
    ...(await calendarOf(row, lessons)),
    lessons: lessons
      .filter((l) => l.status === "booked")
      .map((l) => {
        const p = zonedParts(l.startsAt, row.timezone);
        return { ...lessonCard(l, true), day: dateKey(p), time: `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}` };
      }),
  });
});
