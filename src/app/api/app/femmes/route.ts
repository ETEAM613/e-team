import { json, options, withVisitor } from "@/lib/server/app-api";
import { liveCard, teacherCard } from "@/lib/server/app-cards";
import { upcomingLives } from "@/lib/server/live";
import { listTeachers } from "@/lib/server/teachers";
import { CATALOG } from "@/lib/subjects";
import { byAvailability } from "@/lib/teacher-filters";

export const OPTIONS = options;

/** Espace Femmes : jamais envoyé à un compte homme. */
export const GET = withVisitor(async (user) => {
  if (user && user.gender !== "femme") return json({ error: "Cet espace est réservé aux femmes." }, 403);
  const [teachers, lives] = await Promise.all([listTeachers("femme"), !user || user.isTest ? [] : upcomingLives(user)]);
  return json({
    subjects: CATALOG.femme.subjects.map((s) => ({ id: s.id, label: s.label })),
    teachers: teachers.filter((t) => t.accepts.includes("femme")).sort(byAvailability).map(teacherCard),
    lives: lives.slice(0, 6).map(liveCard),
  });
});
