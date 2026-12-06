"use client";

import { useActionState } from "react";
import { saveFund } from "@/app/actions/engagement";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import { btn, input } from "@/components/ui";

type Fund = { id: string; title: string; description: string; goal: number; raised: number; active: boolean };

/** Création / modification d'une cagnotte. */
export default function FundForm({ fund }: { fund: Fund | null }) {
  const [state, action, pending] = useActionState(saveFund, undefined);
  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className={`space-y-3 rounded-[1.5rem] border bg-white p-5 ${fund ? "border-line" : "border-dashed border-brand-300"}`}>
      <input type="hidden" name="id" value={fund?.id ?? ""} />
      <p className="font-extrabold">{fund ? fund.title : "Nouvelle cagnotte"}</p>
      <input name="title" defaultValue={fund?.title} placeholder="Titre" className={`${input} !py-2`} />
      <textarea name="description" defaultValue={fund?.description} rows={3} placeholder="Description" className={`${input} !py-2`} />
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-muted">Objectif (€)</span>
          <input name="goal" type="number" min={0} defaultValue={fund?.goal ?? 0} className={`${input} !py-2`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-muted">Collecté (€)</span>
          <input name="raised" type="number" min={0} defaultValue={fund?.raised ?? 0} className={`${input} !py-2`} />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="active" defaultChecked={fund?.active ?? true} className="accent-[var(--color-brand-500)]" /> Visible sur le site
      </label>
      <FormError state={state} />
      <button disabled={pending} className={`${btn.dark} !py-2 text-sm`}>{fund ? "Enregistrer" : "Créer la cagnotte"}</button>
    </KeepForm>
  );
}
