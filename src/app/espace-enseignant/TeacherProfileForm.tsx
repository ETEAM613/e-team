"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { Lock, Sparkles } from "lucide-react";
import KeepForm from "@/components/KeepForm";
import Avatar from "@/components/Avatar";
import { saveTeacherProfile } from "@/app/actions/account";
import { CALL_MODES, LANGUAGES, type Gender } from "@/lib/data";
import { TIMEZONES } from "@/lib/time";
import SubjectPicker from "./SubjectPicker";
import PhotoInput from "./PhotoInput";
import { SaveBadge, useProfileAutoSave } from "./autosave";
import FormError from "@/components/FormError";
import { btn, input } from "@/components/ui";

type Initial = {
  name: string;
  photo: string;
  bio: string;
  timezone: string;
  subjects: string[];
  languages: string[];
  levels: string[];
  kids: boolean;
  callModes: string[];
  phone: string;
};

const MIN_BIO = 150;

function Checks({ name, options, selected }: { name: string; options: { value: string; label: string }[]; selected: string[] }) {
  return (
    <div className="flex flex-wrap gap-2" data-field={name}>
      {options.map((o) => (
        <label
          key={o.value}
          className="flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 text-sm font-semibold has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:checked]:text-brand-700"
        >
          <input type="checkbox" name={name} value={o.value} defaultChecked={selected.includes(o.value)} className="accent-[var(--color-brand-500)]" />
          {o.label}
        </label>
      ))}
    </div>
  );
}

const asOptions = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }));

export default function TeacherProfileForm({ initial, gender, status, save }: { /** Donné par l'administration : elle enregistre avec le bouton, pas toute seule. */ save?: typeof saveTeacherProfile; initial: Initial; gender: Gender; status: "draft" | "pending" | "approved" | "rejected" }) {
  const [state, action, pending] = useActionState(save ?? saveTeacherProfile, undefined);
  const [name, setName] = useState(initial.name);
  const [photo, setPhoto] = useState(initial.photo);
  const [bio, setBio] = useState(initial.bio);
  const [tz, setTz] = useState(initial.timezone);
  const formRef = useRef<HTMLFormElement>(null);
  // En ligne ou en vérification : un texte à moitié écrit ne doit pas partir, on attend la fin de la saisie
  const live = status === "approved" || status === "pending";
  const auto = useProfileAutoSave(formRef, initial.photo, live);

  const bare = name.trim().replace(/^(ha)?rav\.?\s+/i, "");
  const shown = bare ? (gender === "homme" ? `Rav ${bare}` : bare) : "Votre nom";
  const missing = Math.max(0, MIN_BIO - bio.trim().length);

  return (
    <KeepForm
      ref={formRef}
      noValidate
      action={(data) => auto.settle().then(() => startTransition(() => action(data)))}
      onChange={(e) => !save && auto.changed(e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && ["text", "tel"].includes(e.target.type)))}
      onBlur={save ? undefined : auto.left}
      invalid={state?.field} message={state?.error}
      className="mt-8 space-y-6 rounded-[2rem] border border-line bg-white p-6 sm:p-8"
    >
      {!save && <SaveBadge state={auto.state} live={live} />}
      <PhotoInput
        value={photo}
        onChange={(v) => {
          setPhoto(v);
          if (!save) auto.changed(false);
        }}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Prénom et nom</span>
          <input name="name" required value={name} onChange={(e) => setName(e.target.value)} className={input} placeholder="David Cohen" />
          {gender === "homme" && <span className="mt-1 block text-xs text-muted">Affiché sur le site : « {shown} »</span>}
        </label>
        <label className="block">
          <span className="mb-1.5 flex items-center gap-1.5 text-sm font-bold">Pays où j&apos;habite <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs font-bold text-muted"><Lock className="h-3 w-3" /> non public</span></span>
          <select name="timezone" value={tz} onChange={(e) => setTz(e.target.value)} className={input}>
            {TIMEZONES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
          <span className="mt-1 block text-xs text-muted">Ne sera pas affiché sur le site : il sert uniquement à vos horaires, à Chabbat et aux fêtes. Seule l&apos;équipe e-team le voit.</span>
        </label>
      </div>

      {/* Présentation : la partie la plus importante */}
      <div className="rounded-2xl border-2 border-brand-200 bg-brand-50/50 p-5">
        <p className="flex items-center gap-2 text-lg font-extrabold">
          <Sparkles className="h-5 w-5 text-brand-500" /> Votre présentation, la partie la plus importante de votre profil
        </p>
        <p className="mt-2 text-sm">
          <strong>Ce texte est public.</strong> C&apos;est votre carte de visite : c&apos;est en le lisant que les élèves choisissent leur enseignant, selon
          votre façon de parler, ce que vous proposez et votre manière de penser.
        </p>
        <p className="mt-2 text-sm">Écrivez comme si vous parliez directement à un futur élève, en disant « je » :</p>
        <ul className="mt-2 space-y-1 text-sm">
          <li>• <strong>Qui vous êtes</strong> : votre parcours, en quelques mots.</li>
          <li>• <strong>Ce que vous proposez</strong> : les matières, pour qui, ce que l&apos;élève va apprendre avec vous.</li>
          <li>• <strong>Votre manière d&apos;enseigner</strong> : votre méthode, votre façon de voir l&apos;étude, ce qui vous tient à cœur.</li>
        </ul>
        <p className="mt-3 rounded-xl bg-white p-3 text-sm italic text-muted">
          Exemple : « Je suis Roch Collel depuis 15 ans. J&apos;aime faire découvrir la Guemara à ceux qui pensent qu&apos;elle n&apos;est pas pour eux : on
          avance pas à pas, je vérifie que chaque raisonnement est compris avant de continuer… »
        </p>
        <textarea
          name="bio"
          required
          rows={7}
          maxLength={3000}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className={`${input} mt-4`}
          placeholder="Je suis… Je propose… Avec moi, l'élève…"
        />
        <p className={`mt-1 text-xs font-semibold ${missing ? "text-amber-700" : "text-emerald-700"}`}>
          {missing ? `Encore ${missing} caractère${missing > 1 ? "s" : ""} minimum` : "✓ Longueur suffisante"} · {bio.trim().length} / 3000
        </p>

        <p className="mt-5 text-xs font-bold uppercase tracking-wider text-muted">Voici ce que les élèves verront</p>
        <div className="mt-2 flex gap-4 rounded-2xl border border-line bg-white p-4">
          <Avatar name={shown} gradient="from-brand-500 to-indigo-600" size={72} photo={photo || null} />
          <div className="min-w-0">
            <p className="font-display text-lg font-extrabold">{shown}</p>
            <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm text-ink/80">{bio.trim() || "Votre présentation apparaîtra ici."}</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-surface p-5">
        <p className="mb-1 text-lg font-extrabold">Matières enseignées</p>
        <p className="mb-4 text-xs text-muted">Cochez une matière pour voir ses précisions (type d&apos;étude, traités, parties…).</p>
        <SubjectPicker gender={gender} initialKids={initial.kids} initialTokens={initial.subjects} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-bold">Langues</p>
          <Checks name="languages" options={asOptions(LANGUAGES)} selected={initial.languages} />
        </div>
        <div>
          <p className="mb-2 text-sm font-bold">Niveaux</p>
          <Checks name="levels" options={asOptions(["Débutant", "Intermédiaire", "Avancé"])} selected={initial.levels} />
        </div>
      </div>

      <div className="rounded-2xl bg-surface p-5">
        <p className="mb-1 text-sm font-bold">Comment faites-vous cours ?</p>
        <p className="mb-3 text-xs text-muted">Cochez une, deux ou les trois options. L&apos;élève choisira parmi elles au moment du cours.</p>
        <Checks name="callModes" options={CALL_MODES.map((m) => ({ value: m.value, label: m.label }))} selected={initial.callModes} />
        <label className="mt-4 block max-w-sm">
          <span className="mb-1.5 block text-sm font-bold">Numéro pour WhatsApp / téléphone</span>
          <input name="phone" type="tel" defaultValue={initial.phone} className={input} placeholder="+33612345678" />
          <span className="mt-1 block text-xs text-muted">Format international. Visible par l&apos;élève uniquement au moment du cours.</span>
        </label>
      </div>

      <FormError state={state} />

      <div className="flex flex-wrap gap-3">
        {live ? (
          <button name="intent" value="submit" disabled={pending} className={btn.primary}>Enregistrer les modifications</button>
        ) : (
          <>
            <button name="intent" value="submit" disabled={pending} className={btn.primary}>Envoyer pour validation</button>
            <button name="intent" value="draft" disabled={pending} className={btn.outline}>Enregistrer et finir plus tard</button>
          </>
        )}
      </div>
    </KeepForm>
  );
}
