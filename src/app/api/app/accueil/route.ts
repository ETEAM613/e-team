import { json, options, withUser } from "@/lib/server/app-api";
import { lessonCard, liveCard } from "@/lib/server/app-cards";
import { nowMs } from "@/lib/server/clock";
import { studentLessons, teacherLessons } from "@/lib/server/lessons";
import { upcomingLives } from "@/lib/server/live";
import { unreadCount } from "@/lib/server/messages";
import { openSosForTeacher } from "@/lib/server/sos";
import { getTeacherRowByUser } from "@/lib/server/teachers";
import { CATALOG } from "@/lib/subjects";

export const OPTIONS = options;

const HOME_SUBJECTS = 6;

/** Tout ce que montre l'écran d'accueil, en une seule demande. */
export const GET = withUser(async (user) => {
  const teacher = user.role === "enseignant";
  const now = nowMs();
  const [lessons, lives, profile, unread, sos] = await Promise.all([
    teacher ? teacherLessons(user.id) : studentLessons(user.id),
    // Les comptes de démonstration ne voient pas les vrais cours collectifs
    user.isTest ? [] : upcomingLives(user),
    teacher ? getTeacherRowByUser(user.id) : null,
    unreadCount(user.id),
    teacher ? openSosForTeacher(user) : [],
  ]);
  const upcoming = lessons.filter((l) => l.status === "booked" && l.startsAt.getTime() + l.durationMin * 60_000 > now);
  return json({
    user: { firstName: user.firstName, lastName: user.lastName, email: user.email, gender: user.gender, role: user.role },
    lessons: upcoming.slice(0, teacher ? 10 : 3).map((l) => lessonCard(l, teacher)),
    live: lives[0] ? liveCard(lives[0]) : null,
    subjects: CATALOG[user.gender].subjects.slice(0, HOME_SUBJECTS).map((s) => ({ id: s.id, label: s.label })),
    unread,
    sos: sos.length,
    teacherStatus: teacher ? (profile?.status ?? "draft") : null,
  });
});
