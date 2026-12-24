"use client";

import { useActionState } from "react";
import { saveFund } from "@/app/actions/engagement";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import { btn, input } from "@/components/ui";

type Fund = { id: string; title: string; description: string; active: boolean };

/** Création / modification d'une cagnotte. */
export default function FundForm({ fund, received }: { fund: Fund | null; received: string }) {
  const [state, action, pending] = useActionState(saveFund, undefined);
  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className={`space-y-3 rounded-[1.5rem] border bg-white p-5 ${fund ? "border-line" : "border-dashed border-brand-300"}`}>
      <input type="hidden" name="id" value={fund?.id ?? ""} />
      <div><p className="text-lg font-extrabold">{fund ? fund.title : "Nouvelle cagnotte"}</p>{received && <p className="text-sm font-semibold text-emerald-800">Reçu : {received}</p>}</div>
      <input name="title" aria-label="Titre" defaultValue={fund?.title} placeholder="Titre" className={`${input} !py-2`} />
      <textarea name="description" aria-label="Description" defaultValue={fund?.description} rows={3} placeholder="Description" className={`${input} !py-2`} />
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="active" defaultChecked={fund?.active ?? true} className="accent-[var(--color-brand-500)]" /> Visible sur le site
      </label>
      <FormError state={state} />
      <button disabled={pending} className={`${btn.dark} !py-2 text-sm`}>{fund ? "Enregistrer" : "Créer la cagnotte"}</button>
    </KeepForm>
  );
}
