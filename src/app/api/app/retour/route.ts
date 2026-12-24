import { body, json, options, str, withVisitor } from "@/lib/server/app-api";
import { donationSummary, syncCardSession, syncDonationSession, syncIntent, syncSponsorConfirm } from "@/lib/server/payments";
import { stripeEnabled } from "@/lib/server/stripe";
import { money } from "@/lib/engagement";

export const OPTIONS = options;

/** Après un paiement (dans l'application, ou retour de la page Stripe) : on enregistre le résultat tout de suite (le webhook le fait aussi). */
export const POST = withVisitor(async (user, request) => {
  const b = await body(request);
  const id = str(b.id);
  if (!/^(cs|pi|seti)_\w+$/.test(id) || !stripeEnabled()) return json({ done: false });
  try {
    if (!id.startsWith("cs_")) {
      const r = await syncIntent(id, user?.id ?? null);
      const d = b.kind === "merci" && r.donationId ? await donationSummary(r.donationId) : null;
      return json({ done: r.done, amount: d ? money(d.amount_cents / 100, d.currency) : null, monthly: d?.kind === "don_mensuel" });
    }
    if (b.kind === "carte" && user) return json({ done: await syncCardSession(id, user.id) });
    if (b.kind === "confirme" && user) return json({ done: await syncSponsorConfirm(id, user.id) });
    if (b.kind === "merci") {
      const d = await syncDonationSession(id);
      return json({ done: d?.status === "paid", amount: d ? money(d.amount_cents / 100, d.currency) : null, monthly: d?.kind === "don_mensuel" });
    }
  } catch (err) {
    console.error("[e-team] retour de Stripe :", err);
  }
  return json({ done: false });
});
