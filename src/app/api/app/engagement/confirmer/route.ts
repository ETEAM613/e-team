import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { sponsorConfirmUrl } from "@/lib/server/payments";
import { stripeEnabled } from "@/lib/server/stripe";

export const OPTIONS = options;

/** Page Stripe pour régler soi-même un don de parrainage qui n'est pas passé. */
export const POST = withUser(async (user, request) => {
  const url = stripeEnabled() ? await sponsorConfirmUrl(user, str((await body(request)).id), "app") : null;
  return url ? json({ url }) : json({ error: "Ce don est déjà réglé." }, 400);
});
