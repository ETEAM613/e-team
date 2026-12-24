import { body, json, options, STUDENTS_ONLY, withUser } from "@/lib/server/app-api";
import { cardSetupUrl, cardSheet, payFromApp } from "@/lib/server/payments";
import { stripeEnabled } from "@/lib/server/stripe";

export const OPTIONS = options;

/** Enregistrer la carte, sans débit : formulaire Stripe dans l'application, sinon la page Stripe. */
export const POST = withUser(async (user, request) => {
  if (user.role !== "eleve") return json({ error: STUDENTS_ONLY }, 403);
  if (!stripeEnabled()) return json({ error: "L'enregistrement de la carte ouvre dans quelques jours." }, 400);
  const native = (await body(request)).native === true;
  return json(await payFromApp(native, () => cardSheet(user), () => cardSetupUrl(user, "app")));
});
