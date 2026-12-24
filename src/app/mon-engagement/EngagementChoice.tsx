"use client";

import { useActionState, useState } from "react";
import { HandHeart, HeartHandshake } from "lucide-react";
import { chooseSponsor, requestSponsorship } from "@/app/actions/engagement";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import { btn, input } from "@/components/ui";
import { BILLING_CYCLES, CURRENCIES, HOUR_RATE, money, TIERS, type BillingCycle, type Currency, type Engagement } from "@/lib/engagement";

export default function EngagementChoice({
  current,
  currentTier,
  currentCycle,
  currentCurrency,
  hasCard,
}: {
  current: Engagement;
  currentTier: number | null;
  currentCycle: BillingCycle;
  currentCurrency: Currency;
  hasCard: boolean;
}) {
  const [mode, setMode] = useState<"sponsor" | "request">(current === "waiting" ? "request" : "sponsor");
  const [tier, setTier] = useState<number>(currentTier ?? 1);
  const [currency, setCurrency] = useState<Currency>(currentCurrency);
  const rate = HOUR_RATE[currency];
  const [sState, sAction, sPending] = useActionState(chooseSponsor, undefined);
  const [rState, rAction, rPending] = useActionState(requestSponsorship, undefined);

  return (
    <div className="mt-5 space-y-5">
      <p className="text-muted">
        Sur e-team, personne ne reste sans étudier. Chaque élève choisit l&apos;une des deux options ci-dessous — dans les deux cas, vous continuez vos
        cours avec votre enseignant. <strong className="text-ink">Cliquez sur l&apos;option qui vous correspond</strong>, puis remplissez le formulaire juste en dessous.
      </p>
      <div className="grid gap-4 lg:grid-cols-2">
        {([
          {
            value: "sponsor",
            badge: "Option A",
            title: current === "sponsor" ? "Je reste parrain" : "Je parraine",
            Icon: HandHeart,
            text: "J'ai les moyens : j'étudie, et en plus je fais étudier un autre élève. Je gagne double.",
            steps: [
              "Je choisis mon niveau (×1 à ×5) et ma monnaie (€, $ ou ₪)",
              "J'enregistre ma carte une seule fois, sans être débité",
              "Je suis prélevé selon mes heures réellement étudiées, au rythme que je choisis",
              "Chaque versement est un don, avec reçu fiscal",
            ],
            tone: "bg-ink text-white",
            sel: "ring-4 ring-brand-400",
          },
          {
            value: "request",
            badge: "Option B",
            title: "Je me fais parrainer",
            Icon: HeartHandshake,
            text: "Je suis étudiant ou je n'ai pas les moyens : je demande que mes cours soient offerts par les donateurs.",
            steps: [
              "J'indique ma situation et j'explique en quelques mots",
              "L'équipe e-team étudie ma demande (en toute confidentialité)",
              "On peut me demander un justificatif ou m'appeler",
              "Je reçois des heures d'étude offertes et je réserve mes cours",
            ],
            tone: "bg-gradient-to-br from-pink-500 via-rose-500 to-orange-400 text-white",
            sel: "ring-4 ring-pink-300",
          },
        ] as const).map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => setMode(o.value)}
            aria-pressed={mode === o.value}
            className={`relative overflow-hidden rounded-[2rem] p-7 text-left transition ${o.tone} ${mode === o.value ? o.sel : "opacity-80 hover:opacity-100"}`}
          >
            <span className="flex items-center justify-between gap-3">
              <span className="inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-bold ring-1 ring-white/25">{o.badge}</span>
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${mode === o.value ? "bg-white text-ink" : "bg-white/15"}`}>
                {mode === o.value ? "✓ Choisi" : "Choisir"}
              </span>
            </span>
            <span className="mt-4 flex items-center gap-3 text-2xl font-extrabold">
              <o.Icon className="h-7 w-7 shrink-0" /> {o.title}
            </span>
            <span className="mt-2 block text-white/85">{o.text}</span>
            <span className="mt-4 block text-xs font-bold uppercase tracking-[0.12em] text-white/70">Comment ça marche</span>
            <ol className="mt-2 space-y-1.5 text-sm">
              {o.steps.map((x, i) => (
                <li key={x} className="flex gap-2">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/20 text-xs font-bold">{i + 1}</span> {x}
                </li>
              ))}
            </ol>
          </button>
        ))}
      </div>
      <h3 className="pt-2 text-xl font-extrabold">
        {mode === "sponsor" ? (current === "sponsor" ? "Option A — changer mon niveau" : "Option A — je deviens parrain") : "Option B — ma demande de parrainage"}
      </h3>
      {mode === "sponsor" ? (
        <KeepForm action={sAction} invalid={sState?.field} message={sState?.error} className="space-y-4 rounded-[2rem] border border-line bg-white p-6 sm:p-8">
          <input type="hidden" name="tier" value={tier} />
          {current !== "sponsor" && (
            <div>
              <input type="hidden" name="currency" value={currency} />
              <p className="mb-2 text-sm font-bold">Je suis prélevé en</p>
              <div className="grid grid-cols-3 gap-1 rounded-full bg-surface p-1 sm:max-w-md">
                {CURRENCIES.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setCurrency(c.value)}
                    className={`rounded-full py-2 text-sm font-bold transition ${currency === c.value ? "bg-white shadow-sm" : "text-muted"}`}
                  >
                    {c.symbol} {c.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="text-muted">
            Chaque mois, vous offrez à d&apos;autres élèves autant d&apos;heures d&apos;étude que vous en avez suivies — ou 2, 3, 4, 5 fois plus. Base :{" "}
            <strong className="text-ink">{money(rate, currency)} l&apos;heure</strong> ({money(rate / 2, currency)} la demi-heure).
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" data-field="tier">
            {TIERS.map((t) => (
              <button
                key={t.level}
                type="button"
                onClick={() => setTier(t.level)}
                className={`rounded-2xl border-2 p-4 text-left transition ${tier === t.level ? "border-brand-500 bg-brand-50" : "border-line hover:border-brand-300"}`}
              >
                <span className={`block h-2 w-10 rounded-full bg-gradient-to-r ${t.tone}`} />
                <span className="mt-3 block font-extrabold">{t.name}</span>
                <span className="block text-2xl font-extrabold text-brand-600">×{t.level}</span>
                <span className="mt-1 block text-xs text-muted">{t.desc}</span>
                <span className="mt-2 block text-xs font-bold">1 h étudiée = {money(rate * t.level, currency)} offerts</span>
              </button>
            ))}
          </div>
          {current !== "sponsor" && (
            <fieldset data-field="cycle">
              <legend className="mb-2 text-sm font-bold">Quand souhaitez-vous être prélevé ?</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {BILLING_CYCLES.map((c) => (
                  <label key={c.value} className="flex cursor-pointer gap-2 rounded-2xl border-2 border-line p-3 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                    <input type="radio" name="cycle" value={c.value} defaultChecked={c.value === currentCycle} className="mt-0.5 accent-[var(--color-brand-500)]" />
                    <span>
                      <span className="block font-bold">{c.label}</span>
                      <span className="block text-xs text-muted">{c.desc}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <p className="rounded-2xl bg-surface p-4 text-sm text-muted">
            Vous êtes prélevé uniquement selon les heures réellement étudiées (vous et vos enfants), au rythme choisi. Chaque versement est un don à
            l&apos;association, avec reçu fiscal.
            {!hasCard && " À l’étape suivante, vous enregistrez votre carte bancaire dans le formulaire sécurisé de Stripe : aucun montant n’est débité à ce moment-là."}
          </p>
          <FormError state={sState} />
          <button disabled={sPending} className={btn.primary}>
            {current === "sponsor" ? "Changer de niveau" : hasCard ? "Je deviens parrain" : "Je deviens parrain et j’enregistre ma carte"}
          </button>
        </KeepForm>
      ) : (
        <KeepForm action={rAction} invalid={rState?.field} message={rState?.error} className="space-y-4 rounded-[2rem] border border-line bg-white p-6 sm:p-8">
          <p className="text-muted">
            Vous êtes étudiant ou vous n&apos;avez pas les moyens ? Expliquez-nous votre situation : l&apos;équipe e-team étudie chaque demande et vous attribue des heures
            d&apos;étude financées par nos donateurs. Nous pourrons vous demander un justificatif ou vous appeler.
          </p>
          <fieldset data-field="situation">
            <legend className="mb-2 text-sm font-bold">Ma situation</legend>
            <div className="flex flex-wrap gap-2">
              {([
                ["etudiant", "Je suis étudiant(e)"],
                ["difficultes", "J'ai des difficultés financières"],
                ["autre", "Autre"],
              ] as const).map(([v, l]) => (
                <label key={v} className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-semibold has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                  <input type="radio" name="situation" value={v} required className="accent-[var(--color-brand-500)]" /> {l}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">Quelques mots sur votre situation</span>
            <textarea name="message" rows={4} required minLength={20} maxLength={2000} className={input} />
          </label>
          <label className="block max-w-sm">
            <span className="mb-1.5 block text-sm font-bold">Téléphone (obligatoire : nous vous appelons)</span>
            <input name="phone" type="tel" required autoComplete="tel" maxLength={25} className={input} placeholder="+33612345678" />
          </label>
          <FormError state={rState} />
          <button disabled={rPending} className={btn.dark}>Envoyer ma demande</button>
        </KeepForm>
      )}
    </div>
  );
}
