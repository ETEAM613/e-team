"use client";

import { useActionState, useState } from "react";
import { Heart } from "lucide-react";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import { startDonation } from "@/app/actions/payments";
import { input } from "@/components/ui";

const AMOUNTS = [18, 36, 80, 180, 360];
const HALF_HOUR_EUR = 13; // une demi-heure d'étude

export default function DonationForm({ funds, defaults }: { funds: { id: string; title: string }[]; defaults?: { name: string; email: string } }) {
  const [state, action, pending] = useActionState(startDonation, undefined);
  const [amount, setAmount] = useState(80);
  const [custom, setCustom] = useState("");
  const [monthly, setMonthly] = useState(false);

  const value = custom ? Math.max(0, Number(custom) || 0) : amount;
  const halfHours = Math.floor(value / HALF_HOUR_EUR);
  const offered = halfHours >= 2 ? `${Math.floor(halfHours / 2)} h${halfHours % 2 ? " 30" : ""}` : `${halfHours * 30} min`;

  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className="rounded-[2rem] border border-line bg-white p-7 sm:p-9">
      <input type="hidden" name="amount" value={value} />
      <input type="hidden" name="monthly" value={monthly ? "1" : "0"} />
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
        {AMOUNTS.map((a) => (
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
            {a} €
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
          placeholder="Autre montant (€)"
          className={input}
        />
      </label>

      <div className="mt-6 rounded-2xl bg-gradient-to-br from-pink-50 to-orange-50 p-5 ring-1 ring-pink-100">
        <p className="font-display text-2xl font-extrabold text-rose-600">
          = {offered} d&apos;étude offerte{halfHours > 1 ? "s" : ""}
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

      <div className="mt-5">
        <FormError state={state} />
      </div>
      <button
        disabled={value <= 0 || pending}
        className="mt-7 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-6 py-4 text-lg font-bold text-white shadow-lg shadow-pink-500/30 transition hover:brightness-110 disabled:opacity-50"
      >
        <Heart className="h-5 w-5 fill-white" /> {pending ? "Ouverture du paiement sécurisé…" : `Donner ${value} €${monthly ? " / mois" : ""}`}
      </button>
      <p className="mt-3 text-center text-xs text-muted">
        Paiement sécurisé par Stripe · don à l&apos;association · reçu fiscal envoyé par e-mail{monthly ? " · don mensuel arrêtable à tout moment" : ""}
      </p>
    </KeepForm>
  );
}
