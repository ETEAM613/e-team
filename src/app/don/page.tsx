import type { Metadata } from "next";
import { Heart, ShieldCheck } from "lucide-react";
import PageHero from "@/components/PageHero";
import { listFunds } from "@/lib/server/funds";
import { eur, HOUR_RATE, money, type Currency } from "@/lib/engagement";
import DonationForm from "./DonationForm";
import { getCurrentUser } from "@/lib/server/auth";
import { stripeEnabled } from "@/lib/server/stripe";
import { syncDonationSession } from "@/lib/server/payments";
import { getTaxInfo } from "@/lib/server/receipts";

export const metadata: Metadata = { title: "Cagnottes et dons" };

export default async function DonatePage({ searchParams }: { searchParams: Promise<{ merci?: string }> }) {
  const { merci } = await searchParams;
  // Retour de la page de paiement Stripe
  const thanks = merci && merci.startsWith("cs_") && stripeEnabled() ? await syncDonationSession(merci).catch(() => null) : null;
  const funds = await listFunds();
  const user = await getCurrentUser();
  const taxInfo = user ? await getTaxInfo(user.email) : null;
  // Monnaie proposée d'abord selon le pays de la personne (elle peut toujours changer)
  const defaultCurrency: Currency = user?.timezone === "Asia/Jerusalem" ? "ils" : user?.timezone?.startsWith("America/") ? "usd" : "eur";

  return (
    <>
      <PageHero
        eyebrow="Association e-team · cagnottes"
        title="Offrez l'étude de la Torah"
        text="e-team est une association : chaque heure d'étude est financée par des donateurs. Choisissez la cagnotte que vous souhaitez soutenir. Chaque don donne droit à un reçu fiscal."
        gradient="from-pink-500 via-rose-500 to-orange-400"
        icon={<Heart className="h-7 w-7 fill-white" />}
      />

      {thanks && (
        <section className="container-page pt-10">
          <div className="rounded-[2rem] bg-emerald-50 p-7 text-emerald-900 ring-1 ring-emerald-100">
            <p className="text-2xl font-extrabold">Merci {thanks.name} ! 🙏</p>
            <p className="mt-1">
              {thanks.status === "paid"
                ? `Votre don de ${money(thanks.amount_cents / 100, thanks.currency)}${thanks.kind === "don_mensuel" ? " par mois" : ""} est bien reçu. Un e-mail de confirmation vous a été envoyé.`
                : "Votre don est en cours de validation par votre banque. Vous recevrez un e-mail dès qu’il sera confirmé."}
            </p>
          </div>
        </section>
      )}

      {funds.length > 0 && (
        <section className="container-page grid gap-4 pt-10 md:grid-cols-2">
          {funds.map((f) => {
            const pct = f.goal ? Math.min(100, Math.round((f.raised / f.goal) * 100)) : 0;
            return (
              <article key={f.id} className="flex flex-col rounded-[2rem] border border-line bg-white p-7">
                <h2 className="text-2xl font-extrabold">{f.title}</h2>
                <p className="mt-2 flex-1 text-muted">{f.description}</p>
                {f.goal > 0 && (
                  <div className="mt-5">
                    <div className="flex justify-between text-sm font-bold">
                      <span>{eur(f.raised)} collectés</span>
                      <span className="text-muted">objectif {eur(f.goal)}</span>
                    </div>
                    <div className="mt-2 h-3 overflow-hidden rounded-full bg-surface">
                      <div className="h-full rounded-full bg-gradient-to-r from-pink-500 to-orange-400" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}

      <div className="container-page grid gap-8 py-10 lg:grid-cols-[1.2fr_1fr]">
        <DonationForm
          funds={funds.map((f) => ({ id: f.id, title: f.title }))}
          defaults={user ? { name: `${user.firstName} ${user.lastName}`, email: user.email } : undefined}
          defaultCurrency={defaultCurrency}
          taxInfo={taxInfo}
        />
        <aside className="space-y-4">
          <div className="rounded-[2rem] border border-line bg-white p-7">
            <ShieldCheck className="h-7 w-7 text-emerald-500" />
            <h2 className="mt-4 text-xl font-extrabold">Un don, pas un paiement</h2>
            <p className="mt-2 text-muted">
              Tous les versements à e-team sont des dons à l&apos;association, réglés par carte, de façon sécurisée par Stripe. Chaque don donne droit à un reçu fiscal.
            </p>
          </div>
          <div className="rounded-[2rem] bg-ink p-7 text-white">
            <h2 className="text-xl font-extrabold">Une heure d&apos;étude = {money(HOUR_RATE.eur, "eur")} · {money(HOUR_RATE.usd, "usd")} · {money(HOUR_RATE.ils, "ils")}</h2>
            <p className="mt-2 text-white/70">
              {money(HOUR_RATE.eur / 2, "eur")}, {money(HOUR_RATE.usd / 2, "usd")} ou {money(HOUR_RATE.ils / 2, "ils")} offrent une demi-heure d&apos;étude à un élève qui n&apos;en a pas les moyens. Vous payez directement dans votre monnaie, sans frais de conversion.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
