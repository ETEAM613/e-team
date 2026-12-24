import { json, open, options } from "@/lib/server/app-api";
import { transparencyFigures } from "@/lib/server/transparency";
import { eur, HOUR_EUR } from "@/lib/engagement";

export const OPTIONS = options;

/** Chiffres publics des dons. */
export const GET = open(async () => {
  const t = await transparencyFigures();
  const left = Math.max(0, t.collected - t.distributed);
  return json({
    collected: eur(t.collected),
    distributed: eur(t.distributed),
    students: t.sponsoredStudents,
    lessons: t.fundedLessons,
    donors: t.donors,
    hour: eur(HOUR_EUR),
    left: eur(left),
    leftHours: Math.floor(left / HOUR_EUR),
    months: t.months.map((m) => ({ ...m, collectedText: eur(m.collected), distributedText: eur(m.distributed) })),
  });
});
