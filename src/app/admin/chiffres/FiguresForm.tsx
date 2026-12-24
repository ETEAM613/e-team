"use client";

import { useActionState, useState } from "react";
import { saveFigures } from "@/app/actions/admin";
import FormError from "@/components/FormError";
import KeepForm from "@/components/KeepForm";
import { btn, input } from "@/components/ui";

type N = { hours: number; waiting: number };

export default function FiguresForm({ counted, extra }: { counted: N; extra: N }) {
  const [state, action, pending] = useActionState(saveFigures, undefined);
  const [v, setV] = useState({ hours: String(extra.hours), waiting: String(extra.waiting) });
  const rows = [
    { k: "hours" as const, label: "Heures étudiées", unit: "h" },
    { k: "waiting" as const, label: "Élèves qui attendent d'être parrainés", unit: "" },
  ];
  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className="space-y-4">
      {rows.map((r) => (
        <div key={r.k} className="rounded-2xl bg-surface p-4">
          <p className="font-bold">{r.label}</p>
          <div className="mt-2 flex flex-wrap items-end gap-x-5 gap-y-3">
            <p className="text-sm text-muted">Compté par le site<span className="block text-xl font-extrabold text-ink">{counted[r.k]} {r.unit}</span></p>
            <label className="text-sm text-muted">À ajouter<input name={r.k} type="number" min={0} max={1000000} value={v[r.k]} onChange={(e) => setV({ ...v, [r.k]: e.target.value })} className={`${input} mt-1 block !w-36 text-ink`} /></label>
            <p className="text-sm text-muted">Total affiché<span className="block text-xl font-extrabold text-ink">{counted[r.k] + (Number(v[r.k]) || 0)} {r.unit}</span></p>
          </div>
        </div>
      ))}
      <p className="text-sm font-semibold text-amber-900">Ces chiffres servent à demander des dons : ajoutez seulement des heures et des élèves réels.</p>
      <FormError state={state} />
      <button disabled={pending} className={btn.primary}>Enregistrer</button>
    </KeepForm>
  );
}
