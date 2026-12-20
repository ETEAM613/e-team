"use client";

import { useActionState, useState } from "react";
import { Lock, Star } from "lucide-react";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import { sendFeedback } from "@/app/actions/feedback";
import { btn, input } from "@/components/ui";

/** Avis privé de l'élève après le cours (lu uniquement par les administrateurs). */
export default function FeedbackForm({ lessonId }: { lessonId: string }) {
  const [state, action, pending] = useActionState(sendFeedback, undefined);
  const [stars, setStars] = useState(0);

  if (state?.ok) return <p className="rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-700">{state.ok}</p>;

  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className="space-y-4 rounded-2xl border border-line p-5">
      <input type="hidden" name="lesson" value={lessonId} />
      <input type="hidden" name="stars" value={stars || ""} />
      <div>
        <p className="font-extrabold">Votre avis sur ce cours</p>
        <p className="mt-1 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Votre avis est confidentiel : il est lu uniquement par les administrateurs d&apos;e-team. Ni l&apos;enseignant, ni le public ne le verront.
        </p>
      </div>
      <div data-field="stars" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setStars(n)} aria-label={`${n} étoile${n > 1 ? "s" : ""}`}>
            <Star className={`h-8 w-8 ${n <= stars ? "fill-amber-400 text-amber-400" : "text-line"}`} />
          </button>
        ))}
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-bold">Comment s&apos;est passé le cours ?</span>
        <textarea name="comment" rows={3} className={input} placeholder="Ce qui vous a plu, ce qui pourrait être mieux…" />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-bold">Que pourrait-on améliorer sur la plateforme ?</span>
        <textarea name="platform" rows={2} className={input} placeholder="Réservation, vidéo, site… toutes vos idées nous aident." />
      </label>
      <FormError state={state} />
      <button disabled={pending} className={btn.dark}>{pending ? "Envoi…" : "Envoyer mon avis"}</button>
    </KeepForm>
  );
}
