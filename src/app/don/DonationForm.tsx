"use client";

import { useActionState, useState } from "react";
import { Heart } from "lucide-react";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import { startDonation } from "@/app/actions/payments";
import { input } from "@/components/ui";
import TaxInfoFields from "@/components/TaxInfoFields";
import type { TaxInfo } from "@/lib/cerfa";
import { CURRENCIES, DONATION_HOURS, donationPresets, formatHours, HOUR_RATE, money, type Currency } from "@/lib/engagement";

export default function DonationForm({
  funds,
  defaults,
  defaultCurrency = "eur",
  taxInfo,
}: {
  taxInfo?: TaxInfo | null;
  funds: { id: string; title: string }[];
  defaults?: { name: string; email: string };
  defaultCurrency?: Currency;
}) {
  const [state, action, pending] = useActionState(startDonation, undefined);
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [amount, setAmount] = useState(donationPresets(defaultCurrency)[1]);
  const [custom, setCustom] = useState("");
  const [monthly, setMonthly] = useState(false);
  const [wantReceipt, setWantReceipt] = useState(true);

  const symbol = CURRENCIES.find((c) => c.value === currency)?.symbol ?? "€";
  const value = custom ? Math.max(0, Number(custom) || 0) : amount;
  // Une demi-heure d'étude = la moitié du tarif horaire dans la monnaie choisie
  const halfHours = Math.floor(value / (HOUR_RATE[currency] / 2));
  const offered = halfHours >= 2 ? `${Math.floor(halfHours / 2)} h${halfHours % 2 ? " 30" : ""}` : `${halfHours * 30} min`;

  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className="rounded-[2rem] border border-line bg-white p-7 sm:p-9">
      <input type="hidden" name="amount" value={value} />
      <input type="hidden" name="monthly" value={monthly ? "1" : "0"} />
      <input type="hidden" name="currency" value={currency} />

      {/* Monnaie : le don est payé directement dans cette monnaie, sans conversion */}
      <p className="text-sm font-bold">Je donne en</p>
      <div className="mt-2 mb-6 grid grid-cols-3 gap-1 rounded-full bg-surface p-1">
        {CURRENCIES.map((c) => (
          <button
            key={c.value}
            type="button"
            onClick={() => {
              setCurrency(c.value);
              setAmount(donationPresets(c.value)[1]);
              setCustom("");
            }}
            className={`rounded-full py-2.5 text-sm font-bold transition ${currency === c.value ? "bg-white shadow-sm" : "text-muted"}`}
          >
            {c.symbol} {c.label}
          </button>
        ))}
      </div>
      {funds.length > 0 && (
        <label className="mb-6 block">
          <span className="mb-1.5 block text-sm font-bold">Je soutiens la cagnotte</span>
          <select name="fund" defaultValue={funds[0].id} className={input}>
            {funds.map((f) => (
              <option key={f.id} value={f.id}>{f.title}</option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1">
        {[false, true].map((m) => (
          <button
            key={String(m)}
            type="button"
            onClick={() => setMonthly(m)}
            className={`rounded-full py-2.5 text-sm font-bold transition ${monthly === m ? "bg-white shadow-sm" : "text-muted"}`}
          >
            {m ? "Don mensuel" : "Don ponctuel"}
          </button>
        ))}
      </div>

      <p className="mt-7 font-bold" data-field="amount">Montant</p>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
        {donationPresets(currency).map((a, i) => (
          <button
            key={a}
            type="button"
            onClick={() => {
              setAmount(a);
              setCustom("");
            }}
            className={`rounded-2xl py-4 font-display text-xl font-extrabold transition ${
              !custom && amount === a ? "bg-gradient-to-br from-pink-500 to-rose-500 text-white shadow-lg shadow-pink-500/30" : "bg-surface hover:bg-pink-50"
            }`}
          >
            {money(a, currency)}
            <span className={`mt-0.5 block font-sans text-xs font-semibold ${!custom && amount === a ? "text-white/85" : "text-muted"}`}>
              {formatHours(DONATION_HOURS[i] * 60)}
            </span>
          </button>
        ))}
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Autre montant</span>
        <input
          type="number"
          min={1}
          inputMode="numeric"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder={`Autre montant (${symbol})`}
          className={input}
        />
      </label>

      <div className="mt-6 rounded-2xl bg-gradient-to-br from-pink-50 to-orange-50 p-5 ring-1 ring-pink-100">
        <p className="font-display text-2xl font-extrabold text-rose-600">
          = {offered} d&apos;étude offerte{halfHours > 2 ? "s" : ""}
          {monthly ? " chaque mois" : ""}
        </p>
        <p className="mt-1 text-sm text-muted">à un élève qui n&apos;en a pas les moyens</p>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Nom</span>
          <input name="name" required autoComplete="name" defaultValue={state?.fields?.name ?? defaults?.name} className={input} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">E-mail (pour le reçu)</span>
          <input name="email" type="email" required autoComplete="email" defaultValue={state?.fields?.email ?? defaults?.email} className={input} />
        </label>
      </div>
      <label className="mt-4 flex items-center gap-2 text-sm">
        <input type="checkbox" name="anonymous" className="h-4 w-4 accent-pink-500" /> Rester anonyme sur le tableau de transparence
      </label>

      {currency === "eur" ? (
        <div className="mt-6 rounded-2xl border border-line p-5">
          <input type="hidden" name="want_receipt" value={wantReceipt ? "1" : "0"} />
          <label className="flex items-center gap-2 font-bold">
            <input type="checkbox" checked={wantReceipt} onChange={(e) => setWantReceipt(e.target.checked)} className="h-4 w-4 accent-pink-500" />
            Je souhaite un reçu fiscal (réduction d&apos;impôt)
          </label>
          {wantReceipt && (
            <div className="mt-4">
              <TaxInfoFields initial={taxInfo} defaultName={defaults ? { first: defaults.name.split(" ")[0], last: defaults.name.split(" ").slice(1).join(" ") } : undefined} />
              <p className="mt-3 text-xs text-muted">Le reçu (Cerfa n° 11580) vous est envoyé automatiquement par e-mail dès que le paiement est confirmé.</p>
            </div>
          )}
        </div>
      ) : (
        <p className="mt-6 rounded-2xl bg-surface p-4 text-sm text-muted">Le reçu fiscal français (réduction d&apos;impôt) est disponible pour les dons en euros.</p>
      )}

      <div className="mt-5">
        <FormError state={state} />
      </div>
      <button
        disabled={value <= 0 || pending}
        className="mt-7 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-6 py-4 text-lg font-bold text-white shadow-lg shadow-pink-500/30 transition hover:brightness-110 disabled:opacity-50"
      >
        <Heart className="h-5 w-5 fill-white" /> {pending ? "Ouverture du paiement sécurisé…" : `Donner ${money(value, currency)}${monthly ? " / mois" : ""}`}
      </button>
      <p className="mt-3 text-center text-xs text-muted">
        Paiement sécurisé par Stripe · don à l&apos;association · reçu fiscal envoyé par e-mail{monthly ? " · don mensuel arrêtable à tout moment" : ""}
      </p>
    </KeepForm>
  );
}
