import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { payFromApp, sponsorConfirmSheet, sponsorConfirmUrl } from "@/lib/server/payments";
import { stripeEnabled } from "@/lib/server/stripe";

export const OPTIONS = options;

/** Régler soi-même un don de parrainage qui n'est pas passé. */
export const POST = withUser(async (user, request) => {
  const b = await body(request);
  const id = str(b.id);
  const pay = stripeEnabled() ? await payFromApp(b.native === true, () => sponsorConfirmSheet(user, id), async () => (await sponsorConfirmUrl(user, id, "app")) ?? "") : null;
  return pay && ("sheet" in pay || pay.url) ? json(pay) : json({ error: "Ce don est déjà réglé." }, 400);
});
