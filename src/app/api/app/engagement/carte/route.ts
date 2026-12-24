import { json, options, STUDENTS_ONLY, withUser } from "@/lib/server/app-api";
import { cardSetupUrl } from "@/lib/server/payments";
import { stripeEnabled } from "@/lib/server/stripe";

export const OPTIONS = options;

/** Page Stripe où la carte s'enregistre, sans débit. */
export const POST = withUser(async (user) => {
  if (user.role !== "eleve") return json({ error: STUDENTS_ONLY }, 403);
  if (!stripeEnabled()) return json({ error: "L'enregistrement de la carte ouvre dans quelques jours." }, 400);
  return json({ url: await cardSetupUrl(user, "app") });
});
