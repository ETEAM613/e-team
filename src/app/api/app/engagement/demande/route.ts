import { body, json, options, str, STUDENTS_ONLY, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { askSponsorship } from "@/lib/server/sponsoring";

export const OPTIONS = options;

/** « Je me fais parrainer ». */
export const POST = withUser(async (user, request) => {
  if (user.role !== "eleve") return json({ error: STUDENTS_ONLY }, 403);
  const b = await body(request);
  const r = await askSponsorship(user, { situation: str(b.situation), message: str(b.message), phone: str(b.phone) });
  return "code" in r ? json({ error: failText(r), field: r.field }, 400) : json(r);
});
