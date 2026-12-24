import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { syncCardSession, syncDonationSession, syncSponsorConfirm } from "@/lib/server/payments";
import { stripeEnabled } from "@/lib/server/stripe";
import { money } from "@/lib/engagement";

export const OPTIONS = options;

/** Retour de la page Stripe : on enregistre le résultat tout de suite (le webhook le fait aussi). */
export const POST = withUser(async (user, request) => {
  const b = await body(request);
  const id = str(b.id);
  if (!id.startsWith("cs_") || !stripeEnabled()) return json({ done: false });
  try {
    if (b.kind === "carte") return json({ done: await syncCardSession(id, user.id) });
    if (b.kind === "confirme") return json({ done: await syncSponsorConfirm(id, user.id) });
    if (b.kind === "merci") {
      const d = await syncDonationSession(id);
      return json({ done: d?.status === "paid", amount: d ? money(d.amount_cents / 100, d.currency) : null, monthly: d?.kind === "don_mensuel" });
    }
  } catch (err) {
    console.error("[e-team] retour de Stripe :", err);
  }
  return json({ done: false });
});
