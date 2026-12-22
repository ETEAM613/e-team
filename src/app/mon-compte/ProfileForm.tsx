"use client";

import { useActionState, useState } from "react";
import KeepForm from "@/components/KeepForm";
import PhotoInput from "@/app/espace-enseignant/PhotoInput";
import { updateMyProfile } from "@/app/actions/account";
import type { MyProfile } from "@/lib/server/my-account";
import { STUDENT_LANGUAGES } from "@/lib/data";
import { TIMEZONES } from "@/lib/time";
import { btn } from "@/components/ui";

const input =
  "w-full rounded-2xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100";

/** Profil de l'élève : tout est facultatif, il le remplit quand il veut. */
export default function ProfileForm({ profile }: { profile: MyProfile }) {
  const [state, action, pending] = useActionState(updateMyProfile, undefined);
  const [photo, setPhoto] = useState(profile.photo);

  return (
    <KeepForm action={action} className="mt-5 space-y-5">
      <PhotoInput value={photo} onChange={setPhoto} optional />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-bold">Pays où j&apos;habite</span>
          <select name="timezone" defaultValue={profile.timezone} className={input}>
            {TIMEZONES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-muted">Pour afficher les cours à votre heure et bloquer Chabbat et les fêtes.</span>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-bold">Ville</span>
          <input name="city" defaultValue={state?.fields?.city ?? profile.city} maxLength={80} autoComplete="address-level2" placeholder="Ex. : Lyon" className={input} />
        </label>
        <label className="block" data-field="phone">
          <span className="mb-1 block text-sm font-bold">Téléphone</span>
          <input
            name="phone"
            type="tel"
            defaultValue={state?.fields?.phone ?? profile.phone}
            autoComplete="tel"
            placeholder="Ex. : +33 6 12 34 56 78"
            className={input}
          />
          <span className="mt-1 block text-xs text-muted">Seulement pour vous joindre en cas de besoin. Jamais affiché.</span>
        </label>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-bold">Les langues que je parle</legend>
        <div className="flex flex-wrap gap-2">
          {STUDENT_LANGUAGES.map((l) => (
            <label key={l} className="cursor-pointer">
              <input type="checkbox" name="languages" value={l} defaultChecked={profile.languages.includes(l)} className="peer sr-only" />
              <span className="inline-block rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold transition peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:text-brand-700">
                {l}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {state?.error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{state.ok}</p>}
      <button disabled={pending} className={`${btn.primary} w-full sm:w-auto`}>
        {pending ? "Enregistrement…" : "Enregistrer mon profil"}
      </button>
    </KeepForm>
  );
}
