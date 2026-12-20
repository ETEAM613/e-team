"use client";

import { useActionState } from "react";
import { Radio } from "lucide-react";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import { proposeLive } from "@/app/actions/live";
import { btn, input } from "@/components/ui";

/** Proposer un cours en direct (date et heure dans le fuseau de l'enseignant). */
export default function LiveProposalForm({ placeLabel }: { placeLabel: string }) {
  const [state, action, pending] = useActionState(proposeLive, undefined);
  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className="space-y-4 rounded-2xl bg-surface p-5">
      <p className="flex items-center gap-2 font-extrabold"><Radio className="h-5 w-5 text-teal-600" /> Proposer un cours en direct</p>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">Titre du cours</span>
        <input name="title" maxLength={160} className={input} placeholder="Ex. : La Paracha de la semaine en 30 minutes" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">Description</span>
        <textarea name="description" rows={3} maxLength={2000} className={input} placeholder="Ce que vous allez étudier, pour qui (débutants, tous niveaux…)" />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Date</span>
          <input name="date" type="date" className={input} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Heure · {placeLabel}</span>
          <input name="time" type="time" step={300} className={input} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Durée</span>
          <select name="duration" defaultValue="45" className={input}>
            <option value="30">30 min</option>
            <option value="45">45 min</option>
            <option value="60">1 heure</option>
            <option value="90">1 h 30</option>
          </select>
        </label>
      </div>
      <p className="text-xs text-muted">Le cours est publié après validation par l&apos;équipe e-team. Il est gratuit et ouvert à tous les élèves inscrits.</p>
      <FormError state={state} />
      <button disabled={pending} className={btn.dark}>{pending ? "Envoi…" : "Proposer ce cours"}</button>
    </KeepForm>
  );
}
