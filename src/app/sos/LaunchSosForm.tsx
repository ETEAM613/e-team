"use client";

import { useActionState, useState } from "react";
import KeepForm from "@/components/KeepForm";
import { Zap } from "lucide-react";
import { launchSos } from "@/app/actions/sos";
import FormError from "@/components/FormError";
import { input } from "@/components/ui";

export default function LaunchSosForm() {
  const [state, action, pending] = useActionState(launchSos, undefined);
  const [duration, setDuration] = useState(30);
  return (
    <KeepForm action={action} className="space-y-5">
      <input type="hidden" name="duration" value={duration} />
      <div>
        <p className="mb-2 text-sm font-bold">Durée du cours</p>
        <div className="grid grid-cols-2 gap-2">
          {[30, 60].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDuration(d)}
              className={`rounded-2xl py-4 font-display text-xl font-extrabold transition ${
                duration === d ? "bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-500/30" : "bg-surface hover:bg-rose-50"
              }`}
            >
              {d === 30 ? "30 min" : "1 heure"}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">Ce que vous voulez étudier (facultatif)</span>
        <input name="subject" maxLength={300} placeholder="Ex. : la Paracha de la semaine, un passage de Guemara…" className={input} />
      </label>
      <FormError state={state} />
      <button
        disabled={pending}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 px-6 py-4 text-lg font-bold text-white shadow-lg shadow-rose-500/30 transition hover:brightness-110 disabled:opacity-60"
      >
        <Zap className="h-5 w-5 fill-white" /> {pending ? "Envoi…" : "Trouver un enseignant maintenant"}
      </button>
    </KeepForm>
  );
}
