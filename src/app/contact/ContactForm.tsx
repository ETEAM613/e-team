"use client";

import { useActionState } from "react";
import { CheckCircle2 } from "lucide-react";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import { sendContact } from "@/app/actions/contact";
import { CONTACT_SUBJECTS } from "@/lib/site";
import { btn, input } from "@/components/ui";

export default function ContactForm({ name, email }: { name: string; email: string }) {
  const [state, action, pending] = useActionState(sendContact, undefined);

  if (state?.ok)
    return (
      <div className="rounded-[2rem] border border-emerald-200 bg-white p-8 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
        <p className="mt-4 text-xl font-extrabold">Message envoyé !</p>
        <p className="mt-2 text-muted">{state.ok}</p>
      </div>
    );

  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className="space-y-4 rounded-[2rem] border border-line bg-white p-7 sm:p-9">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Nom</span>
          <input name="name" required autoComplete="name" defaultValue={name} className={input} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">E-mail</span>
          <input name="email" type="email" required autoComplete="email" defaultValue={email} className={input} />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Sujet</span>
          <select name="subject" className={input} defaultValue={CONTACT_SUBJECTS[0]}>
            {CONTACT_SUBJECTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Téléphone (facultatif)</span>
          <input name="phone" type="tel" autoComplete="tel" className={input} placeholder="Si vous préférez être rappelé" />
        </label>
      </div>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">Message</span>
        <textarea name="message" required rows={6} className={input} />
      </label>
      {/* Champ piège anti-robots, invisible */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <FormError state={state} />
      <button disabled={pending} className={`${btn.primary} w-full !py-3.5`}>{pending ? "Envoi…" : "Envoyer"}</button>
    </KeepForm>
  );
}
