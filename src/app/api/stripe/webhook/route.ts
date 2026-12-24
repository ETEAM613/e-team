import { execute, query } from "@/lib/server/db";
import { verifyWebhook } from "@/lib/server/stripe";
import { markPaid, recordRecurringDonation, syncCardSession, syncDonationSession, syncIntent, syncSponsorConfirm } from "@/lib/server/payments";
import { notify, siteUrl } from "@/lib/server/mail";
import { pushTeam } from "@/lib/server/push-team";

// Stripe prévient le site ici (à déclarer dans Stripe : Développeurs → Webhooks → https://e-team.fr/api/stripe/webhook).
export async function POST(req: Request) {
  const payload = await req.text();
  let event;
  try {
    event = verifyWebhook(payload, req.headers.get("stripe-signature"));
  } catch (err) {
    return new Response(`Signature refusée : ${(err as Error).message}`, { status: 400 });
  }
  const o = event.data.object as Record<string, unknown> & { id: string; metadata?: Record<string, string> };
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        if (o.mode === "setup") await syncCardSession(o.id);
        else if (o.metadata?.purpose === "parrainage") await syncSponsorConfirm(o.id);
        else await syncDonationSession(o.id);
        break;
      case "payment_intent.succeeded":
        // « purpose » : payé dans l'application mobile
        if (o.metadata?.purpose) await syncIntent(o.id);
        else if (o.metadata?.donation_id) await markPaid(o.metadata.donation_id);
        break;
      case "setup_intent.succeeded":
        if (o.metadata?.purpose === "carte") await syncIntent(o.id);
        break;
      case "payment_intent.payment_failed": {
        // Dans l'application, la personne voit l'erreur tout de suite et peut réessayer : pas d'e-mail
        const id = o.metadata?.purpose ? null : o.metadata?.donation_id;
        if (id) {
          const err = (o.last_payment_error as { message?: string } | null)?.message ?? "paiement refusé";
          // Les prélèvements de parrainage gèrent eux-mêmes l'échec (e-mail adapté) : rien à faire ici
          const res = await execute("UPDATE donations SET status = 'failed', error = ? WHERE id = ? AND status = 'pending' AND kind <> 'parrainage'", [err.slice(0, 300), id]);
          if (res.affectedRows === 1) {
            const [d] = await query<{ email: string; name: string }>("SELECT email, name FROM donations WHERE id = ?", [id]);
            if (d) pushTeam("Un don n'a pas pu être prélevé", "/admin/paiements", { body: d.name });
            if (d) await notify(d.email, "Votre don n'a pas pu être prélevé", `Bonjour ${d.name},\n\nVotre don n'a pas pu être prélevé (${err}).\nMerci de vérifier votre carte ici :\n${siteUrl()}/mon-engagement\n\nL'équipe e-team`);
          }
        }
        break;
      }
      case "invoice.paid": {
        // Dons mensuels : chaque mois suivant le premier
        const sub = (o.subscription as string | null) ?? ((o.parent as { subscription_details?: { subscription?: string } } | null)?.subscription_details?.subscription ?? null);
        if (sub && o.billing_reason === "subscription_cycle") await recordRecurringDonation(sub, o.id, Number(o.amount_paid ?? 0));
        break;
      }
    }
  } catch (err) {
    console.error("[e-team] webhook Stripe :", event.type, err);
    return new Response("Erreur", { status: 500 });
  }
  return Response.json({ received: true });
}
