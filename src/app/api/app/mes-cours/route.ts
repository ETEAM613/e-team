import { json, options, withUser } from "@/lib/server/app-api";
import { lessonCard } from "@/lib/server/app-cards";
import { nowMs } from "@/lib/server/clock";
import { lessonState, studentLessons, teacherLessons } from "@/lib/server/lessons";

export const OPTIONS = options;

/** Cours à venir, puis ceux des 30 derniers jours (le plus récent d'abord). */
export const GET = withUser(async (user) => {
  const teacher = user.role === "enseignant";
  const now = nowMs();
  const all = (await (teacher ? teacherLessons(user.id) : studentLessons(user.id))).map((l) => ({
    ...lessonCard(l, teacher),
    state: lessonState(l, now).label,
    coming: l.status === "booked" && l.startsAt.getTime() + l.durationMin * 60_000 > now,
  }));
  return json({ coming: all.filter((l) => l.coming), past: all.filter((l) => !l.coming).reverse() });
});
