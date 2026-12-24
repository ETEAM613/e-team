import { body, json, options, str, STUDENTS_ONLY, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { cardSetupUrl, cardSheet, payFromApp } from "@/lib/server/payments";
import { becomeSponsor } from "@/lib/server/sponsoring";

export const OPTIONS = options;

/** « Je parraine ». La réponse dit quoi ouvrir quand il manque la carte. */
export const POST = withUser(async (user, request) => {
  if (user.role !== "eleve") return json({ error: STUDENTS_ONLY }, 403);
  const b = await body(request);
  const r = await becomeSponsor(user, { tier: Number(b.tier), cycle: str(b.cycle) || null, currency: str(b.currency) || null }, (u) =>
    payFromApp(b.native === true, () => cardSheet(u), () => cardSetupUrl(u, "app")),
  );
  if ("code" in r) return json({ error: failText(r), field: r.field }, 400);
  return json({ url: null, ...r.card, tier: r.tier });
});
