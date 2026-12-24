"use client";

import { useState, useTransition } from "react";
import { quickPlan } from "@/app/actions/admin";
import { TIERS } from "@/lib/engagement";

const GROUPS = [
  { label: "Gratuit", options: [["quota:1:week", "1 cours par semaine"], ["quota:2:week", "2 cours par semaine"], ["quota:3:week", "3 cours par semaine"], ["quota:4:month", "4 cours par mois"], ["quota:5:month", "5 cours par mois"], ["free", "Sans limite"]] },
  { label: "Parrain (paie)", options: TIERS.map((t) => [`sponsor:${t.level}`, `${t.name} ×${t.level}`]) },
  { label: "Autre", options: [["waiting", "En attente d'un parrainage"], ["paused", "En pause"], ["none", "Rien (à choisir)"]] },
];

/** Changer la situation d'un élève directement dans une liste. */
export default function QuickPlan({ userId, name }: { userId: string; name: string }) {
  const [value, setValue] = useState("");
  const [tell, setTell] = useState(true);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <select value={value} disabled={busy} onChange={(e) => { setValue(e.target.value); setError(""); }} aria-label={`Changer la situation de ${name}`} className="min-h-10 rounded-full border border-line bg-white px-3 font-bold">
        <option value="">Changer…</option>
        {GROUPS.map((g) => <optgroup key={g.label} label={g.label}>{g.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</optgroup>)}
      </select>
      {value && (
        <>
          <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} className="h-5 w-5 accent-brand-600" /> Prévenir par e-mail</label>
          <button type="button" disabled={busy} onClick={() => start(async () => { const r = await quickPlan(userId, value, tell); if (r?.error) setError(r.error); else setValue(""); })} className="min-h-10 rounded-full bg-ink px-4 font-bold text-white disabled:opacity-50">{busy ? "Un instant…" : "Appliquer"}</button>
          <button type="button" disabled={busy} onClick={() => setValue("")} className="min-h-10 px-2 font-bold text-muted">Annuler</button>
        </>
      )}
      {error && <p role="alert" className="font-semibold text-rose-700">{error}</p>}
    </div>
  );
}
