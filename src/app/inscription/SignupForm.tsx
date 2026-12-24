"use client";

import Link from "next/link";
import KeepForm from "@/components/KeepForm";
import { useActionState, useState, useSyncExternalStore } from "react";
import { BookOpen, GraduationCap } from "lucide-react";
import { signup } from "@/app/actions/auth";
import type { Gender } from "@/lib/data";
import FormError from "@/components/FormError";
import { btn, input } from "@/components/ui";

type Role = "eleve" | "enseignant";

const ROLES: { value: Role; label: string; icon: typeof BookOpen; desc: string; next: string }[] = [
  {
    value: "eleve",
    label: "Je veux étudier",
    icon: BookOpen,
    desc: "Pour moi et mes enfants",
    next: "Ensuite : vous choisissez votre enseignant et réservez votre premier cours. Vos cours et vos enfants se trouvent dans « Mon espace élève ».",
  },
  {
    value: "enseignant",
    label: "Je veux enseigner",
    icon: GraduationCap,
    desc: "Rav, enseignant(e)",
    next: "Ensuite, 3 étapes : 1. votre profil (photo et présentation), 2. vos disponibilités, 3. la validation par l'équipe e-team avant la mise en ligne.",
  },
];

export default function SignupForm({ initialRole, initialGender }: { initialRole: Role; initialGender: Gender | null }) {
  const [role, setRole] = useState<Role>(initialRole);
  const [state, action, pending] = useActionState(signup, undefined);
  // Pays repéré automatiquement par le fuseau du navigateur (modifiable ensuite dans « Mon compte »)
  const tz = useSyncExternalStore(() => () => {}, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => "");

  return (
    <div className="w-full max-w-lg rounded-[2rem] border border-line bg-white p-7 shadow-2xl shadow-brand-500/10 sm:p-9">
      <h1 className="text-3xl font-extrabold">Créer mon compte</h1>
      <p className="mt-2 text-muted">Gratuit, en moins d&apos;une minute.</p>

      <div className="mt-6 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Type de compte">
        {ROLES.map(({ value, label, icon: Icon, desc }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={role === value}
            onClick={() => setRole(value)}
            className={`rounded-3xl border-2 p-5 text-center transition ${
              role === value ? "border-brand-500 bg-brand-50 text-brand-700 shadow-lg shadow-brand-500/15" : "border-line hover:border-brand-300"
            }`}
          >
            <span className={`mx-auto grid h-12 w-12 place-items-center rounded-2xl ${role === value ? "bg-brand-500 text-white" : "bg-surface text-ink"}`}>
              <Icon className="h-6 w-6" />
            </span>
            <span className="mt-3 block font-display text-lg font-extrabold leading-tight">{label}</span>
            <span className="mt-0.5 block text-xs text-muted">{desc}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 rounded-2xl bg-surface p-3 text-sm text-muted">{ROLES.find((r) => r.value === role)?.next}</p>

      <KeepForm action={action} invalid={state?.field} message={state?.error} className="mt-6 space-y-4">
        <input type="hidden" name="role" value={role} />
        <input type="hidden" name="tz" value={tz} />
        <fieldset>
          <legend className="mb-1.5 block text-sm font-bold">Je suis</legend>
          <div className="grid grid-cols-2 gap-2" data-field="gender">
            {([
              ["homme", "Un homme"],
              ["femme", "Une femme"],
            ] as const).map(([value, label]) => (
              <label
                key={value}
                className="flex cursor-pointer items-center gap-2 rounded-2xl border-2 border-line px-4 py-3 font-semibold has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50"
              >
                <input
                  type="radio"
                  name="gender"
                  value={value}
                  required
                  defaultChecked={initialGender === value}
                  className="accent-[var(--color-brand-500)]"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">Prénom</span>
            <input name="firstName" required autoComplete="given-name" defaultValue={state?.fields?.firstName} className={input} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold">Nom</span>
            <input name="lastName" required autoComplete="family-name" defaultValue={state?.fields?.lastName} className={input} />
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">E-mail</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            defaultValue={state?.fields?.email}
            className={input}
            placeholder="vous@exemple.com"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Mot de passe</span>
          <input type="password" name="password" required minLength={8} autoComplete="new-password" className={input} />
          <span className="mt-1 block text-xs text-muted">8 caractères minimum</span>
        </label>

        {role === "enseignant" && (
          <fieldset className="rounded-2xl bg-rose-50/60 p-4 ring-1 ring-rose-100">
            <legend className="sr-only">SOS</legend>
            <p className="text-sm font-bold">Voulez-vous donner des cours immédiats (SOS) ?</p>
            <p className="mt-0.5 text-xs text-muted">
              Quand un élève veut un cours tout de suite (30 min ou 1 h), les enseignants SOS reçoivent un e-mail. Le premier disponible accepte et donne le cours aussitôt. Modifiable à tout moment dans votre espace.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {([["oui", "Oui, je participe"], ["non", "Non merci"]] as const).map(([v, l]) => (
                <label key={v} className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-line bg-white px-3 py-2.5 text-sm font-semibold has-[:checked]:border-rose-400 has-[:checked]:bg-rose-50">
                  <input type="radio" name="sos" value={v} required className="accent-rose-500" /> {l}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <label className="flex items-start gap-2 text-sm">
          <input type="hidden" name="video" value="on" />
          <input type="checkbox" name="terms" required className="mt-1 accent-[var(--color-brand-500)]" />
          <span>
            J&apos;accepte les{" "}
            <a href="/conditions" target="_blank" className="font-bold text-brand-700 underline">conditions générales</a> et la{" "}
            <a href="/confidentialite" target="_blank" className="font-bold text-brand-700 underline">politique de confidentialité</a> d&apos;e-team
            (dont la mesure de mes visites pour améliorer le site, et le suivi des cours vidéo par l&apos;équipe, pour la sécurité).
          </span>
        </label>

        <FormError state={state} />

        <button disabled={pending} className={`${btn.primary} w-full !py-3.5`}>
          {pending ? "Création du compte…" : role === "enseignant" ? "Créer mon compte enseignant" : "Créer mon compte"}
        </button>
        {role === "enseignant" && (
          <p className="text-center text-xs text-muted">Vous compléterez ensuite votre profil, vérifié par l&apos;équipe avant sa mise en ligne.</p>
        )}
      </KeepForm>

      <p className="mt-6 text-center text-sm text-muted">
        Déjà inscrit ?{" "}
        <Link href="/connexion" className="font-bold text-brand-600 hover:underline">Connexion</Link>
      </p>
    </div>
  );
}
