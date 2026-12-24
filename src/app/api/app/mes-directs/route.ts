import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { LIVE_DURATIONS, teacherLives } from "@/lib/server/live";
import { proposeLiveCourse } from "@/lib/server/live-proposals";
import { getTeacherRowByUser } from "@/lib/server/teachers";
import { TIMEZONES } from "@/lib/time";

export const OPTIONS = options;

/** Cours en direct proposés par l'enseignant. */
export const GET = withUser(async (user) => {
  if (user.role !== "enseignant") return json({ error: "Cette page est réservée aux enseignants." }, 403);
  const row = await getTeacherRowByUser(user.id);
  const approved = row?.status === "approved";
  return json({
    approved,
    place: TIMEZONES.find((t) => t.value === row?.timezone)?.label ?? "ton heure",
    today: new Intl.DateTimeFormat("en-CA", { timeZone: row?.timezone ?? "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()),
    durations: LIVE_DURATIONS,
    lives: approved
      ? (await teacherLives(row.id)).map((l) => ({ id: l.id, title: l.title, startsAt: l.startsAt.toISOString(), durationMin: l.durationMin, people: l.registered, status: l.status, note: l.status === "rejected" ? l.adminNote : null }))
      : [],
  });
});

export const POST = withUser(async (user, request) => {
  const b = await body(request);
  const r = await proposeLiveCourse(user, { title: str(b.title), description: str(b.description), date: str(b.date), time: str(b.time), duration: Number(b.duration) });
  return "code" in r ? json({ error: failText(r), field: r.field }, 400) : json(r);
});
