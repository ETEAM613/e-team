"use client";

import Link from "next/link";
import { useActionState, useRef, useState, useTransition } from "react";
import { Clock, Flag, MapPin, MessageCircle, Plus, X } from "lucide-react";
import { publishBinome, reportBinomeRequest, setBinomePaused } from "@/app/actions/binome";
import KeepForm from "@/components/KeepForm";
import { btn, chip, input } from "@/components/ui";
import { MOMENTS } from "@/lib/data";
import type { BinomeCard, MyBinome } from "@/lib/server/binome";
import { REPORT_REASONS } from "@/lib/site";
import { LEVELS } from "@/lib/teacher-filters";

type Card = BinomeCard & { subjectId: string };
type Option = { value: string; label: string };

export default function BinomeBoard({ list, mine, subjects, firstName }: { list: Card[]; mine: MyBinome | null; subjects: Option[]; firstName: string }) {
  const [subject, setSubject] = useState("");
  const [level, setLevel] = useState("");
  const [editing, setEditing] = useState(false);
  const [reported, setReported] = useState<Card | null>(null);
  // On ne propose que les matières qui ont des demandes
  const used = subjects.filter((s) => list.some((r) => r.subjectId === s.value));
  const shown = list.filter((r) => (!subject || r.subjectId === subject) && (!level || r.level === level));

  return (
    <>
      <Mine key={`${mine?.status}-${mine?.text}`} mine={mine} subjects={subjects} firstName={firstName} editing={editing} setEditing={setEditing} />

      {list.length > 0 && (
        <div className="mt-8 flex flex-wrap gap-3">
          <select aria-label="Matière" value={subject} onChange={(e) => setSubject(e.target.value)} className={`${input} !w-auto`}>
            <option value="">Toutes les matières</option>
            {used.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select aria-label="Niveau" value={level} onChange={(e) => setLevel(e.target.value)} className={`${input} !w-auto`}>
            <option value="">Tous les niveaux</option>
            {LEVELS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((r) => (
          <article key={r.id} className="flex flex-col rounded-[2rem] border border-line bg-white p-6">
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-lg font-extrabold text-white">{r.firstName[0]?.toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-extrabold">{r.firstName}</h2>
                {r.city && <p className="flex items-center gap-1 text-sm text-muted"><MapPin className="h-3.5 w-3.5" /> {r.city}</p>}
              </div>
              <button type="button" onClick={() => setReported(r)} aria-label={`Signaler la demande de ${r.firstName}`} className="rounded-full p-2 text-muted hover:bg-surface hover:text-rose-600"><Flag className="h-4 w-4" /></button>
            </div>
            <Tags subject={r.subject} level={r.level} moments={r.moments} />
            <p className="mt-3 flex-1 whitespace-pre-wrap break-words">« {r.text} »</p>
            <Link href={`/messages?binome=${r.id}`} className={`${btn.primary} mt-5 !py-2.5 text-sm`}><MessageCircle className="h-4 w-4" /> Proposer d&apos;étudier ensemble</Link>
          </article>
        ))}
      </div>
      {shown.length === 0 && (
        <p className="mt-6 rounded-[2rem] border border-dashed border-line bg-white p-8 text-center text-muted">
          {list.length ? "Aucune demande ne correspond à ce choix." : "Pas encore de demande. Publiez la vôtre : les autres pourront vous écrire."}
        </p>
      )}
      {reported && <Report key={reported.id} r={reported} close={() => setReported(null)} />}
    </>
  );
}

function Tags({ subject, level, moments }: { subject: string; level: string; moments: string[] }) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
      <span className={chip}>{subject}</span>
      <span className="rounded-full bg-surface px-2.5 py-1">{level}</span>
      {moments.map((m) => <span key={m} className="flex items-center gap-1 rounded-full bg-surface px-2.5 py-1"><Clock className="h-3 w-3" /> {m}</span>)}
    </div>
  );
}

/** Ma demande : la publier, la modifier, la mettre en pause. */
function Mine({ mine, subjects, firstName, editing, setEditing }: { mine: MyBinome | null; subjects: Option[]; firstName: string; editing: boolean; setEditing: (on: boolean) => void }) {
  const [state, action, pending] = useActionState(async (before: Awaited<ReturnType<typeof publishBinome>>, form: FormData) => {
    const r = await publishBinome(before, form);
    if (r?.ok) setEditing(false);
    return r;
  }, undefined);
  const [working, start] = useTransition();

  if (mine?.status === "removed")
    return <p className="rounded-[2rem] bg-rose-50 p-6 font-semibold text-rose-700">L&apos;équipe a retiré votre demande. <Link href="/contact" className="underline">Écrivez-nous</Link> pour en savoir plus.</p>;

  if (editing)
    return (
      <KeepForm action={action} invalid={state?.field} message={state?.error} className="space-y-4 rounded-[2rem] border border-line bg-white p-6 sm:p-8">
        <h2 className="text-xl font-extrabold">Ma demande de binôme</h2>
        <p className="text-sm text-muted">Les autres verront votre prénom ({firstName}), votre ville si elle est dans votre profil, et ce que vous écrivez ici. Rien d&apos;autre.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">Matière</span>
            <select name="subject" required defaultValue={mine?.subject ?? ""} className={input}>
              <option value="" disabled>Choisir…</option>
              {subjects.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">Mon niveau</span>
            <select name="level" required defaultValue={mine?.level ?? ""} className={input}>
              <option value="" disabled>Choisir…</option>
              {LEVELS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
        </div>
        <fieldset data-field="moments">
          <legend className="text-sm font-bold">Mes moments (plusieurs possibles)</legend>
          <div className="mt-2 flex flex-wrap gap-4">
            {MOMENTS.map((m) => (
              <label key={m.value} className="flex items-center gap-2 font-semibold">
                <input type="checkbox" name="moments" value={m.value} defaultChecked={mine?.moments.includes(m.value)} className="h-5 w-5 accent-emerald-600" /> {m.label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block space-y-1.5">
          <span className="text-sm font-bold">Ce que je cherche</span>
          <textarea name="text" required minLength={20} maxLength={500} rows={3} defaultValue={mine?.text} className={input} placeholder="Ex. : avancer dans Bérakhot, 3 soirs par semaine, 30 minutes." />
        </label>
        {state?.error && !state.field && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{state.error}</p>}
        <div className="flex flex-wrap gap-3">
          <button disabled={pending} className={btn.primary}>{pending ? "Envoi…" : mine ? "Enregistrer" : "Publier"}</button>
          <button type="button" onClick={() => setEditing(false)} className={btn.outline}>Annuler</button>
        </div>
      </KeepForm>
    );

  if (!mine)
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-[2rem] bg-emerald-50 p-6">
        <p className="font-semibold">Dites ce que vous cherchez : les autres pourront vous écrire.</p>
        <button onClick={() => setEditing(true)} className={btn.primary}><Plus className="h-4 w-4" /> Publier ma demande</button>
      </div>
    );

  const open = mine.status === "open";
  return (
    <div className="rounded-[2rem] bg-emerald-50 p-6">
      <p className="text-sm font-bold text-emerald-800">{open ? "Votre demande est en ligne" : "Votre demande est en pause : personne ne la voit"}</p>
      <Tags subject={subjects.find((s) => s.value === mine.subject)?.label ?? ""} level={mine.level} moments={MOMENTS.filter((m) => mine.moments.includes(m.value)).map((m) => m.label)} />
      <p className="mt-3 whitespace-pre-wrap break-words">« {mine.text} »</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button onClick={() => setEditing(true)} className={`${btn.outline} !px-4 !py-2 text-sm`}>Modifier</button>
        <button disabled={working} onClick={() => start(() => setBinomePaused(open))} className={`${btn.outline} !px-4 !py-2 text-sm`}>{open ? "J'ai trouvé, mettre en pause" : "Remettre en ligne"}</button>
      </div>
    </div>
  );
}

function Report({ r, close }: { r: Card; close: () => void }) {
  const [state, action, pending] = useActionState(reportBinomeRequest, undefined);
  const shown = useRef(false);
  return (
    <dialog
      ref={(el) => {
        if (el && !shown.current) {
          shown.current = true;
          el.showModal();
        }
      }}
      onClose={close}
      className="m-auto w-[min(92vw,28rem)] rounded-[2rem] p-6 backdrop:bg-ink/50"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-xl font-extrabold">Signaler la demande de {r.firstName}</h2>
        <button type="button" onClick={close} aria-label="Fermer" className="rounded-full p-1 hover:bg-surface"><X className="h-5 w-5" /></button>
      </div>
      {state?.ok ? (
        <p className="mt-4 rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-800">{state.ok}</p>
      ) : (
        <KeepForm action={action} className="mt-4 space-y-3">
          <input type="hidden" name="id" value={r.id} />
          <select name="reason" required defaultValue="" className={input} aria-label="Raison du signalement">
            <option value="" disabled>Pourquoi ?</option>
            {REPORT_REASONS.map((x) => <option key={x}>{x}</option>)}
          </select>
          <textarea name="details" rows={3} maxLength={1000} placeholder="Expliquez en quelques mots (facultatif)" className={input} />
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" name="block" defaultChecked className="accent-rose-600" /> Bloquer aussi cette personne</label>
          {state?.error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{state.error}</p>}
          <button disabled={pending} className="w-full rounded-full bg-rose-600 px-6 py-3 font-bold text-white hover:bg-rose-700 disabled:opacity-50">{pending ? "Envoi…" : "Envoyer le signalement"}</button>
        </KeepForm>
      )}
    </dialog>
  );
}
