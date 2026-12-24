import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, CreditCard } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { lastStripeError, publishableKey, stripeCheck, stripeEnabled, stripeTestMode } from "@/lib/server/stripe";
import { recentDonations, sponsorLines } from "@/lib/server/payments";
import { adminChargeNow, adminRetry } from "@/app/actions/payments";
import { BILLING_CYCLES, eur, formatHours, money, sponsorAmount, tierOf, TO_EUR } from "@/lib/engagement";

export const metadata: Metadata = { title: "Paiements et dons" };

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const KIND: Record<string, string> = { don: "Don", don_mensuel: "Don mensuel", parrainage: "Parrainage" };

export default async function PaymentsAdminPage() {
  await requireAdmin();
  const enabled = stripeEnabled();
  const check = enabled ? await stripeCheck() : null;
  const lastError = lastStripeError();
  const lines = await sponsorLines();
  const donations = await recentDonations(80);
  // Total en euros (équivalent approximatif pour les dons en dollars ou en shekels)
  const paid = Math.round(donations.filter((d) => d.status === "paid").reduce((s, d) => s + (d.amount_cents / 100) * TO_EUR[d.currency], 0));

  return (
    <div className="container-page max-w-6xl py-12">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Administration
      </Link>
      <h1 className="mt-3 flex items-center gap-3 text-4xl font-extrabold">
        <CreditCard className="h-9 w-9" /> Paiements et dons
      </h1>

      {!enabled ? (
        <p className="mt-6 rounded-[1.5rem] bg-amber-50 p-5 font-semibold text-amber-800">
          Stripe n&apos;est pas encore branché : ajoutez STRIPE_SECRET_KEY et STRIPE_WEBHOOK_SECRET dans les variables d&apos;environnement Hostinger.
        </p>
      ) : check && !check.ok ? (
        <div className="mt-6 rounded-[1.5rem] bg-rose-50 p-5 font-semibold text-rose-800">
          <p>Stripe refuse la connexion. Clé utilisée : {check.kind}</p>
          <p className="mt-2 text-sm font-medium">Réponse de Stripe : {check.message}</p>
        </div>
      ) : stripeTestMode() ? (
        <p className="mt-6 rounded-[1.5rem] bg-sky-50 p-5 font-semibold text-sky-800">
          Mode test Stripe : aucun vrai argent n&apos;est prélevé (carte de test 4242 4242 4242 4242).
        </p>
      ) : (
        <p className="mt-6 rounded-[1.5rem] bg-emerald-50 p-5 font-semibold text-emerald-800">
          Stripe est en service. Les prélèvements de parrainage partent automatiquement (vérification chaque heure).
        </p>
      )}
      {enabled && !publishableKey() && (
        <p className="mt-3 rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">
          Application mobile : pour payer sans quitter l&apos;application, ajoutez STRIPE_PUBLISHABLE_KEY (la clé publiable, pk_live_…) dans les variables d&apos;environnement Hostinger. En attendant, elle ouvre la page Stripe.
        </p>
      )}
      {lastError && (
        <p className="mt-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
          Dernière erreur Stripe ({new Date(lastError.at).toLocaleString("fr-FR", { timeZone: "Asia/Jerusalem" })}, {lastError.path}) : {lastError.message}
        </p>
      )}

      <section className="mt-8">
        <h2 className="text-2xl font-extrabold">Parrains</h2>
        <p className="mt-1 text-sm text-muted">
          Chaque parrain est prélevé automatiquement selon son rythme (après chaque cours, chaque dimanche ou le 1er du mois) : heures étudiées × 26 €/h × niveau.
          Un cours est compté 2 heures après sa fin, s&apos;il a bien eu lieu.
        </p>
        {lines.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-surface p-5 text-muted">Aucun parrain pour le moment.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-[1.5rem] border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="bg-surface text-left text-xs uppercase text-muted">
                <tr>
                  <th className="p-3">Parrain</th>
                  <th className="p-3">Niveau</th>
                  <th className="p-3">Rythme</th>
                  <th className="p-3">Carte</th>
                  <th className="p-3">Pas encore prélevé</th>
                  <th className="p-3">Dernier prélèvement</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {lines.map((l) => (
                  <tr key={l.userId}>
                    <td className="p-3">
                      <p className="font-bold">{l.name}</p>
                      <p className="text-xs text-muted">{l.email}</p>
                    </td>
                    <td className="p-3">{tierOf(l.tier)?.name} ×{l.tier}</td>
                    <td className="p-3">{BILLING_CYCLES.find((c) => c.value === l.cycle)?.label}</td>
                    <td className="p-3">{l.card ?? <span className="font-bold text-amber-700">aucune</span>}</td>
                    <td className="p-3">
                      {formatHours(l.openMinutes)} · <strong>{money(sponsorAmount(l.openMinutes, l.tier, l.currency), l.currency)}</strong>
                      {l.dueMinutes > 0 && <span className="block text-xs text-brand-600">dont {money(l.dueAmount, l.currency)} à prélever maintenant</span>}
                    </td>
                    <td className="p-3">
                      {l.lastStatus === "paid" && <span className="font-bold text-emerald-700">Réussi</span>}
                      {l.lastStatus === "pending" && <span className="font-bold text-amber-700">En cours</span>}
                      {l.lastStatus === "failed" && <span className="font-bold text-rose-700" title={l.lastError ?? ""}>Échoué : {l.lastError}</span>}
                      {!l.lastStatus && <span className="text-muted">—</span>}
                    </td>
                    <td className="p-3 text-right">
                      {enabled && l.card && l.lastStatus === "failed" && (
                        <form action={adminRetry.bind(null, l.userId)}>
                          <button className="rounded-full bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100">Réessayer</button>
                        </form>
                      )}
                      {enabled && l.card && l.lastStatus !== "failed" && l.openMinutes > 0 && (
                        <form action={adminChargeNow.bind(null, l.userId)}>
                          <button className="rounded-full bg-surface px-3 py-1.5 text-xs font-bold hover:bg-brand-50">Prélever maintenant</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold">Derniers versements</h2>
        <p className="mt-1 text-sm text-muted">Total reçu (versements affichés, en équivalent euros) : <strong className="text-ink">≈ {eur(paid)}</strong></p>
        {donations.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-surface p-5 text-muted">Aucun versement pour le moment.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line rounded-[1.5rem] border border-line bg-white">
            {donations.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <span className="w-32 text-muted">{dateFmt.format(d.created_at)}</span>
                <span className="w-24 font-bold">{KIND[d.kind] ?? d.kind}</span>
                <span className="min-w-40 flex-1">
                  {d.name} <span className="text-muted">· {d.email}</span>
                  {d.period && <span className="block text-xs text-muted">{d.period}</span>}
                </span>
                <strong>{money(d.amount_cents / 100, d.currency)}</strong>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${d.status === "paid" ? "bg-emerald-50 text-emerald-700" : d.status === "failed" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}
                  title={d.error ?? undefined}
                >
                  {d.status === "paid" ? "Payé" : d.status === "failed" ? "Échoué" : "En attente"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
