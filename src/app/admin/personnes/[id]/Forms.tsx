"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { bookFor, saveInfos, saveNote, slotsFor, writeToPerson } from "@/app/actions/admin";
import type { FormState } from "@/app/actions/auth";
import FormError from "@/components/FormError";
import KeepForm from "@/components/KeepForm";
import { btn, input } from "@/components/ui";
import { TIMEZONES } from "@/lib/time";

const L = ({ label, children }: { label: string; children: ReactNode }) => <label className="block"><span className="mb-1 block text-sm font-bold">{label}</span>{children}</label>;
const Send = ({ state, pending, label }: { state: FormState; pending: boolean; label: string }) => (
  <div className="space-y-3"><FormError state={state} /><button disabled={pending} className={`${btn.dark} !py-2.5 text-sm`}>{pending ? "Un instant…" : label}</button></div>
);

export function NoteForm({ userId, note }: { userId: string; note: string }) {
  const [state, action, pending] = useActionState(saveNote.bind(null, userId), undefined);
  return (
    <KeepForm action={action} className="space-y-3">
      <textarea name="note" aria-label="Note" rows={3} maxLength={500} defaultValue={note} placeholder="Ce que l'équipe doit savoir" className={input} />
      <Send state={state} pending={pending} label="Enregistrer la note" />
    </KeepForm>
  );
}

export function WriteForm({ userId }: { userId: string }) {
  const [state, action, pending] = useActionState(writeToPerson.bind(null, userId), undefined);
  return (
    // Après l'envoi, le formulaire repart vide
    <KeepForm key={state?.ok ? "sent" : "draft"} action={action} invalid={state?.field} message={state?.error} className="space-y-3">
      <L label="Sujet"><input name="subject" maxLength={150} className={input} /></L>
      <L label="Message"><textarea name="message" rows={5} maxLength={5000} className={input} /></L>
      <p className="text-sm text-muted">« Bonjour » et « L&apos;équipe e-team » s&apos;ajoutent tout seuls.</p>
      <Send state={state} pending={pending} label="Envoyer l'e-mail" />
    </KeepForm>
  );
}

type Infos = { first: string; last: string; email: string; phone: string; city: string; gender: string; timezone: string };
export function InfosForm({ userId, infos, canGender, canEmail }: { userId: string; infos: Infos; canGender: boolean; canEmail: boolean }) {
  const [state, action, pending] = useActionState(saveInfos.bind(null, userId), undefined);
  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <L label="Prénom"><input name="first" defaultValue={infos.first} className={input} /></L>
        <L label="Nom"><input name="last" defaultValue={infos.last} className={input} /></L>
        <L label="E-mail (sert à se connecter)"><input name="email" type="email" defaultValue={infos.email} readOnly={!canEmail} className={input} /></L>
        <L label="Téléphone"><input name="phone" type="tel" defaultValue={infos.phone} className={input} /></L>
        <L label="Ville"><input name="city" defaultValue={infos.city} className={input} /></L>
        <L label="Lieu de vie (horaires de Chabbat)"><select name="timezone" defaultValue={infos.timezone} className={input}>{TIMEZONES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></L>
        {canGender && <L label="Homme ou femme"><select name="gender" defaultValue={infos.gender} className={input}><option value="homme">Homme</option><option value="femme">Femme</option></select></L>}
      </div>
      <Send state={state} pending={pending} label="Enregistrer" />
    </KeepForm>
  );
}

type Teacher = { slug: string; name: string; adult: boolean; kids: string[] };
type Child = { id: string; name: string; gender: string };
const slotFmt = (iso: string, tz: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(iso));

/** L'équipe réserve un cours à la place de l'élève. */
export function BookForm({ userId, teachers, childrenList, tz }: { userId: string; teachers: Teacher[]; childrenList: Child[]; tz: string }) {
  const [state, action, pending] = useActionState(bookFor.bind(null, userId), undefined);
  const [child, setChild] = useState("");
  const [slug, setSlug] = useState("");
  const [duration, setDuration] = useState(30);
  const [found, setFound] = useState<{ key: string; slots: string[] } | null>(null);
  const kid = childrenList.find((c) => c.id === child);
  const list = teachers.filter((t) => (kid ? t.kids.includes(kid.gender) : t.adult));
  const key = `${slug}|${duration}|${state?.ok ?? ""}`;
  useEffect(() => {
    if (!slug) return;
    let alive = true;
    slotsFor(userId, slug, duration).then((slots) => alive && setFound({ key, slots }), () => alive && setFound({ key, slots: [] }));
    return () => { alive = false; };
  }, [userId, slug, duration, key]);
  const slots = found?.key === key ? found.slots : null;
  return (
    <KeepForm action={action} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {childrenList.length > 0 && <L label="Pour qui"><select name="child" value={child} onChange={(e) => { setChild(e.target.value); setSlug(""); }} className={input}><option value="">L&apos;élève</option>{childrenList.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></L>}
        <L label="Enseignant"><select name="slug" value={slug} onChange={(e) => setSlug(e.target.value)} className={input}><option value="">{list.length ? "Choisir" : "Aucun enseignant possible"}</option>{list.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select></L>
        <L label="Durée"><select name="duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={input}><option value={30}>30 min</option><option value={60}>1 h</option></select></L>
        {slug && <L label="Jour et heure (heure de l'élève)"><select name="start" className={input}>{!slots ? <option value="">Je cherche…</option> : slots.length ? slots.map((s) => <option key={s} value={s}>{slotFmt(s, tz)}</option>) : <option value="">Aucun créneau libre</option>}</select></L>}
        <L label="Sujet (facultatif)"><input name="subject" maxLength={80} className={input} /></L>
      </div>
      <label className="flex items-center gap-2.5 text-sm font-semibold"><input type="checkbox" name="offered" defaultChecked className="h-5 w-5 accent-brand-600" /> Offrir ce cours, en plus de sa formule</label>
      <Send state={state} pending={pending || !slots?.length} label="Réserver ce cours" />
    </KeepForm>
  );
}
