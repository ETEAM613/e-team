import { body, json, options, withUser, withVisitor } from "@/lib/server/app-api";
import { lessonCard, teacherCard } from "@/lib/server/app-cards";
import { nowMs } from "@/lib/server/clock";
import { studentLessons } from "@/lib/server/lessons";
import { addChildTo, childrenOf } from "@/lib/server/my-account";
import { listKidsTeachers } from "@/lib/server/teachers";
import { CATALOG, subjectIds } from "@/lib/subjects";
import { byAvailability, LEVELS } from "@/lib/teacher-filters";

export const OPTIONS = options;

/** Espace Enfants : les enfants du compte, leurs prochains cours et les enseignants pour enfants. */
export const GET = withVisitor(async (user) => {
  const [children, lessons, teachers] = await Promise.all([user ? childrenOf(user.id) : [], user ? studentLessons(user.id) : [], listKidsTeachers()]);
  const now = nowMs();
  const next = lessons.filter((l) => l.childId && l.status === "booked" && l.startsAt.getTime() + l.durationMin * 60_000 > now);
  return json({
    children: children.map((c) => {
      const l = next.find((x) => x.childId === c.id);
      return { id: c.id, firstName: c.first_name, age: c.age, gender: c.gender, level: c.level, next: l ? lessonCard(l, false) : null };
    }),
    levels: LEVELS,
    subjects: CATALOG.enfant.subjects.map((s) => ({ id: s.id, label: s.label })),
    teachers: teachers
      .sort(byAvailability)
      .map((t) => ({ ...teacherCard(t), accepts: t.accepts.filter((a) => a === "garcon" || a === "fille"), subjectIds: subjectIds(t.subjects) })),
  });
});

export const POST = withUser(async (user, request) => {
  const r = await addChildTo(user, await body(request));
  return "code" in r ? json({ error: r.error, field: r.field }, 400) : json({ id: r.id });
});
