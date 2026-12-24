"use client";

import { useActionState, useState } from "react";
import { savePlan } from "@/app/actions/admin";
import FormError from "@/components/FormError";
import KeepForm from "@/components/KeepForm";
import { btn, input } from "@/components/ui";
import type { Plan, PlanKind } from "@/lib/plan";

type Kind = PlanKind | "";

const KINDS: { value: Kind; title: string; text: string }[] = [
  { value: "quota", title: "Un nombre de cours offerts", text: "Par exemple 1 cours par semaine, ou 5 cours par mois. Ça recommence tout seul." },
  { value: "hours", title: "Une réserve d'heures offertes", text: "Elle diminue à chaque cours, jusqu'à zéro." },
  { value: "free", title: "Cours offerts, sans limite", text: "Cette personne réserve autant qu'elle veut, gratuitement." },
  { value: "", title: "Règle normale", text: "Rien d'offert : elle parraine et paie, ou elle demande à être parrainée." },
  { value: "paused", title: "En pause", text: "Elle ne peut plus réserver. Ses cours déjà réservés restent." },
];
const QUICK = [
  { label: "1 cours par semaine", count: 1, period: "week" },
  { label: "2 cours par semaine", count: 2, period: "week" },
  { label: "4 cours par mois", count: 4, period: "month" },
  { label: "5 cours par mois", count: 5, period: "month" },
] as const;

/** Réglage des cours offerts d'un élève. */
export default function PlanForm({ userId, plan, sponsor, waiting }: { userId: string; plan: Plan | null; sponsor: boolean; waiting: boolean }) {
  const [state, action, pending] = useActionState(savePlan.bind(null, userId), undefined);
  const [kind, setKind] = useState<Kind>(plan?.kind ?? (waiting ? "quota" : ""));
  const [count, setCount] = useState(String(plan?.count || 1));
  const [period, setPeriod] = useState<string>(plan?.period ?? "week");
  const gift = kind === "quota" || kind === "hours" || kind === "free";
  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error}>
      <fieldset className="grid gap-2">
        <legend className="sr-only">Formule</legend>
        {KINDS.map((k) => (
          <label key={k.value} className={`flex cursor-pointer gap-3 rounded-2xl border-2 p-4 ${kind === k.value ? "border-brand-600 bg-brand-50" : "border-line hover:border-brand-300"}`}>
            <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="mt-1 h-5 w-5 accent-brand-600" />
            <span><span className="block font-bold">{k.title}</span><span className="text-sm text-muted">{k.text}</span></span>
          </label>
        ))}
      </fieldset>

      {kind === "quota" && (
        <div className="mt-4 rounded-2xl bg-surface p-4">
          <div className="flex flex-wrap gap-2">
            {QUICK.map((x) => (
              <button key={x.label} type="button" onClick={() => { setCount(String(x.count)); setPeriod(x.period); }} className={`min-h-10 rounded-full px-4 text-sm font-bold ${count === String(x.count) && period === x.period ? "bg-ink text-white" : "border border-line bg-white hover:border-ink"}`}>{x.label}</button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label><span className="mb-1 block text-sm font-bold">Nombre de cours</span><input name="count" type="number" min={1} max={50} value={count} onChange={(e) => setCount(e.target.value)} className={`${input} !w-32`} /></label>
            <label><span className="mb-1 block text-sm font-bold">Chaque</span>
              <select name="period" value={period} onChange={(e) => setPeriod(e.target.value)} className={`${input} !w-60`}><option value="week">semaine (du dimanche au samedi)</option><option value="month">mois</option></select>
            </label>
          </div>
        </div>
      )}
      {kind === "hours" && (
        <label className="mt-4 block rounded-2xl bg-surface p-4"><span className="mb-1 block text-sm font-bold">Nombre d&apos;heures offertes au total</span><input name="hours" type="number" min={0} max={1000} step={0.5} defaultValue={plan?.kind === "hours" ? plan.minutes / 60 : 5} className={`${input} !w-32`} /></label>
      )}
      {gift && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label><span className="mb-1 block text-sm font-bold">Durée d&apos;un cours</span>
            <select name="max" defaultValue={plan?.maxMin === 30 ? "30" : ""} className={input}><option value="">30 min ou 1 h, au choix</option><option value="30">30 min seulement</option></select>
          </label>
          <label><span className="mb-1 block text-sm font-bold">Jusqu&apos;au (facultatif)</span><input name="until" type="date" defaultValue={plan?.until ?? ""} className={input} /></label>
        </div>
      )}
      {gift && sponsor && <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Cette personne paie aujourd&apos;hui. Elle ne sera plus prélevée, même pour ses cours pas encore prélevés.</p>}
      <label className="mt-4 flex items-center gap-2.5 text-sm font-semibold"><input type="checkbox" name="tell" defaultChecked className="h-5 w-5 accent-brand-600" /> Prévenir la personne par e-mail</label>
      <div className="mt-4 space-y-3">
        <FormError state={state} />
        <button disabled={pending} className={btn.primary}>{pending ? "Un instant…" : "Enregistrer"}</button>
      </div>
    </KeepForm>
  );
}
