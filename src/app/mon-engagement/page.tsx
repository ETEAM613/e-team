import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, Clock, CreditCard, HeartHandshake, Sparkles } from "lucide-react";
import { query } from "@/lib/server/db";
import { stripeEnabled } from "@/lib/server/stripe";
import { failedSponsorDonation, syncCardSession, syncSponsorConfirm } from "@/lib/server/payments";
import { setBillingCycle, setCurrency, startCardSetup } from "@/app/actions/payments";
import { requireUser } from "@/lib/server/auth";
import { engagementOf, monthBounds, planFigures, studiedMinutes } from "@/lib/server/engagement";
import { BILLING_CYCLES, CURRENCIES, formatHours, HOUR_RATE, money, sponsorAmount, tierOf, type BillingCycle, type Currency } from "@/lib/engagement";
import { planLabel } from "@/lib/plan";
import { nowMs } from "@/lib/server/clock";
import { btn } from "@/components/ui";
import EngagementChoice from "./EngagementChoice";
import TaxInfoForm from "./TaxInfoForm";
import { DONOR_LOCKED, donorFile } from "@/lib/server/receipts";

export const metadata: Metadata = { title: "Mon engagement" };

export default async function EngagementPage({ searchParams }: { searchParams: Promise<{ carte?: string; confirme?: string }> }) {
  const user = await requireUser("/mon-engagement");
  const { carte, confirme } = await searchParams;
  // Retour après avoir confirmé soi-même un prélèvement de parrainage
  let paymentConfirmed = false;
  if (confirme && confirme.startsWith("cs_") && stripeEnabled()) {
    paymentConfirmed = await syncSponsorConfirm(confirme, user.id).catch(() => false);
  }
  // Retour de la page Stripe : on enregistre la carte tout de suite (le webhook le fait aussi)
  let cardJustSaved = false;
  if (carte && carte.startsWith("cs_") && stripeEnabled()) {
    cardJustSaved = await syncCardSession(carte, user.id).catch(() => false);
  }
  if (user.role !== "eleve") {
    return (
      <div className="container-page max-w-2xl py-16 text-center">
        <h1 className="text-3xl font-extrabold">Mon engagement</h1>
        <p className="mt-3 text-muted">Cette page concerne les élèves.</p>
      </div>
    );
  }

  const info = await engagementOf(user);
  const gift = planFigures(info);
  const failed = info.block === "payment_failed" ? await failedSponsorDonation(user.id) : null;
  const tier = tierOf(info.tier);
  const { start, end } = monthBounds(new Date(nowMs()));
  const minutes = info.engagement === "sponsor" ? await studiedMinutes(user.id, start, end) : 0;
  const [pay] = await query<{ card_label: string | null; billing_cycle: BillingCycle; currency: Currency }>(
    "SELECT card_label, billing_cycle, currency FROM users WHERE id = ?",
    [user.id],
  );
  const cur: Currency = pay?.currency ?? "eur";
  const { locked, tax: taxInfo, receipts: myReceipts } = await donorFile(user);
  const receiptOf = new Map(myReceipts.map((r) => [r.donation_id, r]));
  const history = await query<{ id: string; amount_cents: number; currency: Currency; status: string; period: string | null; kind: string; created_at: Date; error: string | null }>(
    "SELECT id, amount_cents, currency, status, period, kind, created_at, error FROM donations WHERE user_id = ? ORDER BY created_at DESC LIMIT 24",
    [user.id],
  );
  const showTax = info.engagement === "sponsor" || history.some((h) => h.currency === "eur" && h.status === "paid");
  const cycle = BILLING_CYCLES.find((c) => c.value === (pay?.billing_cycle ?? "month"))!;

  return (
    <div className="container-page max-w-4xl py-12">
      <div className="mesh-dark overflow-hidden rounded-[2.5rem] p-8 text-white sm:p-12">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-300">e-team · association</p>
        <h1 className="mt-3 text-4xl font-extrabold leading-tight sm:text-5xl">L&apos;étude de la Torah, offerte de l&apos;un à l&apos;autre</h1>
        <p className="mt-4 max-w-2xl text-lg text-white/80">
          Chaque cours sur e-team est financé par de généreux donateurs, qui offrent des milliers d&apos;heures d&apos;étude. À votre tour de faire étudier quelqu&apos;un : vous étudiez, et vous faites étudier. <strong className="text-white">Vous gagnez double.</strong>
        </p>
      </div>

      {/* Situation actuelle */}
      {info.engagement === "sponsor" && tier && (
        <section className="mt-8 rounded-[2rem] border border-line bg-white p-7">
          <div className="flex flex-wrap items-center gap-4">
            <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br text-white ${tier.tone}`}>
              <Sparkles className="h-7 w-7" />
            </span>
            <div className="flex-1">
              <p className="text-sm font-bold text-muted">Vous êtes parrain</p>
              <p className="text-2xl font-extrabold">Niveau {tier.name} · ×{tier.level}</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-surface p-4">
              <p className="text-xs font-bold uppercase text-muted">Étudié ce mois-ci</p>
              <p className="mt-1 text-xl font-extrabold">{formatHours(minutes)}</p>
            </div>
            <div className="rounded-2xl bg-surface p-4">
              <p className="text-xs font-bold uppercase text-muted">Vous offrez</p>
              <p className="mt-1 text-xl font-extrabold">{formatHours(minutes * tier.level)}</p>
            </div>
            <div className="rounded-2xl bg-brand-50 p-4">
              <p className="text-xs font-bold uppercase text-brand-700">Votre don pour ce mois</p>
              <p className="mt-1 text-xl font-extrabold text-brand-700">{money(sponsorAmount(minutes, tier.level, cur), cur)}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">
            Base : {money(HOUR_RATE[cur], cur)} par heure d&apos;étude ({money(HOUR_RATE[cur] / 2, cur)} la demi-heure). Les cours de vos enfants comptent aussi. Un reçu fiscal vous sera envoyé
            pour chaque don.
          </p>
        </section>
      )}

      {cardJustSaved && (
        <p className="mt-8 flex gap-3 rounded-[1.5rem] bg-emerald-50 p-5 font-semibold text-emerald-800">
          <CreditCard className="mt-0.5 h-5 w-5 shrink-0" /> Votre carte est enregistrée. Merci ! Aucun montant n&apos;a été débité : vous serez prélevé selon les heures étudiées.
        </p>
      )}
      {paymentConfirmed && (
        <p className="mt-8 flex gap-3 rounded-[1.5rem] bg-emerald-50 p-5 font-semibold text-emerald-800">
          <CreditCard className="mt-0.5 h-5 w-5 shrink-0" /> Merci ! Votre don est réglé et vos réservations sont de nouveau ouvertes.
        </p>
      )}
      {carte === "bientot" && (
        <p className="mt-8 rounded-[1.5rem] bg-amber-50 p-5 font-semibold text-amber-800">L&apos;enregistrement de la carte ouvre dans quelques jours.</p>
      )}

      {info.engagement === "sponsor" && (
        <section className="mt-6 grid gap-4 md:grid-cols-2">
          <div className={`rounded-[2rem] border p-7 ${pay?.card_label ? "border-line bg-white" : "border-amber-300 bg-amber-50"}`}>
            <p className="flex items-center gap-2 text-lg font-extrabold">
              <CreditCard className="h-5 w-5" /> Ma carte bancaire
            </p>
            {pay?.card_label ? (
              <p className="mt-2 text-muted">
                <strong className="text-ink">{pay.card_label}</strong> · enregistrée de façon sécurisée chez Stripe (e-team ne voit jamais votre numéro).
              </p>
            ) : (
              <p className="mt-2 text-amber-900">Aucune carte enregistrée. Enregistrez-la pour continuer à réserver : aucun montant n&apos;est débité à ce moment-là.</p>
            )}
            {info.block === "payment_failed" && failed && (
              <div className="mt-3 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
                <p className="font-semibold">
                  Le prélèvement de {money(failed.amount_cents / 100, failed.currency)} ({failed.period}) n&apos;a pas abouti{failed.error ? ` : ${failed.error}` : ""}.
                </p>
                <Link href={`/mon-engagement/confirmer/${failed.id}`} className={`${btn.primary} mt-3 !py-2.5 text-sm`}>
                  Confirmer ce paiement
                </Link>
                <p className="mt-2 text-xs">Ou changez de carte ci-dessous : il sera relancé automatiquement.</p>
              </div>
            )}
            <form action={startCardSetup} className="mt-4">
              <button className={pay?.card_label ? btn.outline : btn.primary}>{pay?.card_label ? "Changer de carte" : "Enregistrer ma carte"}</button>
            </form>
          </div>
          <div className="rounded-[2rem] border border-line bg-white p-7">
            <p className="flex items-center gap-2 text-lg font-extrabold">
              <CalendarClock className="h-5 w-5" /> Quand suis-je prélevé ?
            </p>
            <p className="mt-2 text-sm text-muted">Actuellement : <strong className="text-ink">{cycle.label.toLowerCase()}</strong>. {cycle.desc}.</p>
            <form action={setBillingCycle} className="mt-4 flex flex-wrap gap-2">
              {BILLING_CYCLES.map((c) => (
                <button
                  key={c.value}
                  name="cycle"
                  value={c.value}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${c.value === cycle.value ? "bg-brand-500 text-white" : "bg-surface hover:bg-brand-50"}`}
                >
                  {c.label}
                </button>
              ))}
            </form>
            <p className="mt-6 text-sm font-bold">Monnaie de prélèvement</p>
            <p className="mt-1 text-sm text-muted">Vous êtes prélevé directement dans cette monnaie, sans frais de conversion.</p>
            <form action={setCurrency} className="mt-3 flex flex-wrap gap-2">
              {CURRENCIES.map((c) => (
                <button
                  key={c.value}
                  name="currency"
                  value={c.value}
                  className={`rounded-full px-4 py-2 text-sm font-bold transition ${c.value === cur ? "bg-brand-500 text-white" : "bg-surface hover:bg-brand-50"}`}
                >
                  {c.symbol} {c.label} · {money(HOUR_RATE[c.value], c.value)}/h
                </button>
              ))}
            </form>
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section className="mt-6 rounded-[2rem] border border-line bg-white p-7">
          <h2 className="text-lg font-extrabold">Mes dons</h2>
          <ul className="mt-3 divide-y divide-line">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <span className="w-28 text-muted">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(h.created_at)}</span>
                <span className="flex-1">{h.kind === "parrainage" ? `Parrainage · ${h.period ?? ""}` : h.kind === "don_mensuel" ? "Don mensuel" : "Don"}</span>
                <strong>{money(h.amount_cents / 100, h.currency)}</strong>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${h.status === "paid" ? "bg-emerald-50 text-emerald-700" : h.status === "failed" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}
                  title={h.error ?? undefined}
                >
                  {h.status === "paid" ? "Reçu, merci" : h.status === "failed" ? "Échoué" : "En cours"}
                </span>
                {receiptOf.get(h.id) && (
                  <a href={`/recu/${receiptOf.get(h.id)!.token}`} target="_blank" className="text-xs font-bold text-brand-600 hover:underline">
                    Reçu fiscal n° {receiptOf.get(h.id)!.number_label}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {showTax && (
        <section id="recus" className="mt-6 rounded-[2rem] border border-line bg-white p-7">
          <h2 className="text-lg font-extrabold">Mes reçus fiscaux</h2>
          <p className="mt-1 text-sm text-muted">
            {taxInfo
              ? "Vos reçus (Cerfa n° 11580) vous sont envoyés automatiquement par e-mail après chaque don en euros. Vous pouvez modifier les coordonnées qui y figurent."
              : "Indiquez une fois les coordonnées qui doivent figurer sur vos reçus fiscaux (Cerfa n° 11580). Ensuite, chaque don en euros reçoit son reçu automatiquement par e-mail."}
          </p>
          {locked && <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">{DONOR_LOCKED}</p>}
          {!taxInfo && !locked && <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">Adresse manquante : vos reçus fiscaux attendent ces informations.</p>}
          {!locked && <TaxInfoForm initial={taxInfo} defaultName={{ first: user.firstName, last: user.lastName }} />}
        </section>
      )}

      {info.engagement === "waiting" && (
        <p className="mt-8 flex gap-3 rounded-[1.5rem] bg-amber-50 p-5 font-semibold text-amber-800">
          <Clock className="mt-0.5 h-5 w-5 shrink-0" /> Votre demande de parrainage est en cours d&apos;étude. L&apos;équipe vous contacte rapidement.
        </p>
      )}

      {info.engagement === "sponsored" && (
        <section className="mt-8 rounded-[2rem] border border-line bg-white p-7">
          <p className="flex items-center gap-2 text-2xl font-extrabold">
            <HeartHandshake className="h-7 w-7 text-pink-500" /> Vous êtes parrainé(e)
          </p>
          <p className="mt-2 text-muted">
            Cours offerts : <strong className="text-ink">{gift.granted}</strong> · utilisés : <strong className="text-ink">{gift.used}</strong> · il reste : <strong className="text-ink">{gift.left}</strong>
          </p>
          {info.plan && (info.plan.maxMin || info.plan.until) && <p className="mt-1 text-sm text-muted">{planLabel(info.plan)}</p>}
          <Link href="/enseignants" className={`${btn.primary} mt-5`}>Réserver un cours</Link>
        </section>
      )}

      {/* Choix (ou changement de niveau) */}
      {info.engagement !== "sponsored" && (
        <section className="mt-8">
          <h2 className="text-2xl font-extrabold">{info.engagement === "sponsor" ? "Changer de niveau ou d'option" : "Choisissez votre option : je parraine, ou je me fais parrainer"}</h2>
          {info.engagement === "none" && !info.firstDone && (
            <p className="mt-2 text-sm text-muted">Rien ne presse : vous pourrez choisir après votre premier cours.</p>
          )}
          <EngagementChoice current={info.engagement} currentTier={info.tier} currentCycle={pay?.billing_cycle ?? "month"} currentCurrency={cur} hasCard={!!pay?.card_label} />
        </section>
      )}
    </div>
  );
}
