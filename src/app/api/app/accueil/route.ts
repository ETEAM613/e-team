import { adminTodo } from "@/lib/server/admin";
import { json, options, withUser } from "@/lib/server/app-api";
import { lessonCard, liveCard, teacherCard } from "@/lib/server/app-cards";
import { blockText } from "@/lib/server/app-texts";
import { nowMs } from "@/lib/server/clock";
import { engagementOf } from "@/lib/server/engagement";
import { studentLessons, teacherLessons } from "@/lib/server/lessons";
import { upcomingLives } from "@/lib/server/live";
import { unreadCount } from "@/lib/server/messages";
import { openSosForTeacher } from "@/lib/server/sos";
import { someTeachers } from "@/lib/server/figures";
import { getTeacherRowByUser, listTeachers } from "@/lib/server/teachers";
import { CATALOG } from "@/lib/subjects";

export const OPTIONS = options;

const HOME_SUBJECTS = 6;

/** Tout ce que montre l'écran d'accueil, en une seule demande. */
export const GET = withUser(async (user) => {
  const teacher = user.role === "enseignant";
  const now = nowMs();
  const [lessons, lives, profile, unread, sos, teachers, engagement, todo] = await Promise.all([
    teacher ? teacherLessons(user.id) : studentLessons(user.id),
    // Les comptes de démonstration ne voient pas les vrais cours collectifs
    user.isTest ? [] : upcomingLives(user),
    teacher ? getTeacherRowByUser(user.id) : null,
    unreadCount(user.id),
    teacher ? openSosForTeacher(user) : [],
    teacher ? [] : listTeachers(user.gender),
    user.role === "eleve" ? engagementOf(user) : null,
    user.role === "admin" ? adminTodo() : null,
  ]);
  const upcoming = lessons.filter((l) => l.status === "booked" && l.startsAt.getTime() + l.durationMin * 60_000 > now);
  return json({
    user: { firstName: user.firstName, lastName: user.lastName, email: user.email, gender: user.gender, role: user.role },
    lessons: upcoming.slice(0, teacher ? 10 : 3).map((l) => lessonCard(l, teacher)),
    live: lives[0] ? liveCard(lives[0]) : null,
    subjects: CATALOG[user.gender].subjects.slice(0, HOME_SUBJECTS).map((s) => ({ id: s.id, label: s.label })),
    // Pas toujours les mêmes : le tirage change toutes les heures
    teachers: someTeachers(teachers, 3, new Date().toISOString().slice(0, 13)).map(teacherCard),
    // Ce qui empêche de réserver et que l'élève peut régler lui-même
    todo: engagement?.block && blockText(engagement.block).path ? blockText(engagement.block) : null,
    // Équipe : nombre de choses à traiter (comme dans le menu de l'administration)
    admin: todo ? Object.values({ ...todo, confirm: 0 }).reduce((a, b) => a + b, 0) : null,
    unread,
    sos: sos.length,
    teacherStatus: teacher ? (profile?.status ?? "draft") : null,
  });
});
