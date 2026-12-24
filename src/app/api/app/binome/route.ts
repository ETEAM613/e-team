import { body, json, options, str, strs, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { binomeSubjects, listBinomes, myBinome, saveBinome } from "@/lib/server/binome";
import { MOMENTS } from "@/lib/data";
import { REPORT_REASONS } from "@/lib/site";
import { LEVELS } from "@/lib/teacher-filters";

export const OPTIONS = options;

/** Demandes de binôme des autres, la mienne, et les choix du formulaire. */
export const GET = withUser(async (user) => {
  const [requests, mine] = await Promise.all([listBinomes(user), myBinome(user.id)]);
  return json({ requests, mine, subjects: binomeSubjects(user.gender), levels: LEVELS, moments: MOMENTS, reasons: REPORT_REASONS });
});

/** Publier ou modifier ma demande. */
export const POST = withUser(async (user, request) => {
  const b = await body(request);
  const r = await saveBinome(user, { subject: str(b.subject), level: str(b.level), moments: strs(b.moments), text: str(b.text) });
  return "code" in r ? json({ error: failText(r), field: r.field }, 400) : json(r);
});
