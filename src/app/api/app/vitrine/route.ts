import { json, options, withVisitor } from "@/lib/server/app-api";
import { liveCard, teacherCard } from "@/lib/server/app-cards";
import { APP_PAGES } from "@/lib/server/app-pages";
import { upcomingLives } from "@/lib/server/live";
import { listTeachers } from "@/lib/server/teachers";
import { transparencyFigures } from "@/lib/server/transparency";
import { eur, HOUR_EUR } from "@/lib/engagement";
import { byAvailability } from "@/lib/teacher-filters";

export const OPTIONS = options;

/** Comme la page d'accueil du site : chiffres, questions et, pour un visiteur sans compte, des enseignants et le prochain cours en direct. */
export const GET = withVisitor(async (user) => {
  const [figures, teachers, lives] = await Promise.all([transparencyFigures(), user ? [] : listTeachers(null), user ? [] : upcomingLives(null)]);
  return json({
    teachers: teachers.sort(byAvailability).slice(0, 3).map(teacherCard),
    live: lives[0] ? liveCard(lives[0]) : null,
    // Les vrais chiffres dès qu'ils veulent dire quelque chose, comme sur le site
    figures:
      figures.collected >= 500
        ? [
            { v: eur(figures.collected), l: "collectés depuis le lancement" },
            { v: String(figures.sponsoredStudents), l: "élèves parrainés" },
            { v: figures.fundedLessons.toLocaleString("fr-FR"), l: "cours financés" },
            { v: String(figures.donors), l: "donateurs" },
          ]
        : [
            { v: "100 %", l: "des dons reversés aux cours" },
            { v: eur(HOUR_EUR), l: "= 1 heure d'étude offerte" },
            { v: "66 %", l: "déductibles d'impôt (CERFA)" },
            { v: "Public", l: "comptes vérifiables à tout moment" },
          ],
    faq: APP_PAGES.questions.blocks.flatMap((b) => ("faq" in b ? b.faq : [])),
  });
});
