import { json, options, withVisitor } from "@/lib/server/app-api";
import { liveCard, teacherCard } from "@/lib/server/app-cards";
import { APP_PAGES } from "@/lib/server/app-pages";
import { upcomingLives } from "@/lib/server/live";
import { listTeachers } from "@/lib/server/teachers";
import { impactFigures, someTeachers } from "@/lib/server/figures";

export const OPTIONS = options;

/** Comme la page d'accueil du site : chiffres, questions et, pour un visiteur sans compte, des enseignants et le prochain cours en direct. */
export const GET = withVisitor(async (user) => {
  const [figures, teachers, lives] = await Promise.all([impactFigures(), user ? [] : listTeachers(null), user ? [] : upcomingLives(null)]);
  return json({
    teachers: someTeachers(teachers, 3).map(teacherCard),
    live: lives[0] ? liveCard(lives[0]) : null,
    figures,
    faq: APP_PAGES.questions.blocks.flatMap((b) => ("faq" in b ? b.faq : [])),
  });
});
