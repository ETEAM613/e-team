"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Ban, EllipsisVertical, Flag, X } from "lucide-react";
import KeepForm from "@/components/KeepForm";
import { reportConversation, setBlocked } from "@/app/actions/safety";
import { REPORT_REASONS } from "@/lib/site";
import { input } from "@/components/ui";

/** Menu « ⋮ » d'une conversation : signaler ou bloquer la personne. */
export default function ChatMenu({ conversationId, name, blocked }: { conversationId: string; name: string; blocked: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(reportConversation, undefined);
  const [working, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);
  const item = "flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-bold hover:bg-surface";

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label="Signaler ou bloquer" className="rounded-full p-2 hover:bg-surface">
        <EllipsisVertical className="h-5 w-5" />
      </button>
      {open && (
        <>
          <button type="button" aria-label="Fermer le menu" className="fixed inset-0 z-10 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
            <button type="button" className={item} onClick={() => { setOpen(false); dialog.current?.showModal(); }}>
              <Flag className="h-4 w-4 text-rose-600" /> Signaler
            </button>
            <button
              type="button"
              disabled={working}
              className={`${item} border-t border-line`}
              onClick={() => {
                setOpen(false);
                if (blocked || window.confirm(`Bloquer ${name} ? Vous ne pourrez plus vous écrire ni réserver de cours ensemble. Les cours déjà réservés ne sont pas annulés.`)) start(() => setBlocked(conversationId, !blocked));
              }}
            >
              <Ban className="h-4 w-4" /> {blocked ? "Débloquer" : "Bloquer"}
            </button>
          </div>
        </>
      )}

      <dialog ref={dialog} className="m-auto w-[min(92vw,28rem)] rounded-[2rem] p-6 backdrop:bg-ink/50">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-xl font-extrabold">Signaler {name}</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Fermer" className="rounded-full p-1 hover:bg-surface"><X className="h-5 w-5" /></button>
        </div>
        {state?.ok ? (
          <p className="mt-4 rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-800">{state.ok}</p>
        ) : (
          <KeepForm action={action} className="mt-4 space-y-3">
            <input type="hidden" name="conversationId" value={conversationId} />
            <p className="text-sm text-muted">L&apos;équipe e-team recevra les derniers messages. {name} ne saura pas que c&apos;est vous.</p>
            <select name="reason" required defaultValue="" className={input} aria-label="Raison du signalement">
              <option value="" disabled>Pourquoi ?</option>
              {REPORT_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
            <textarea name="details" rows={3} maxLength={1000} placeholder="Expliquez en quelques mots (facultatif)" className={input} />
            {!blocked && (
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" name="block" defaultChecked className="accent-rose-600" /> Bloquer aussi cette personne
              </label>
            )}
            {state?.error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{state.error}</p>}
            <button disabled={pending} className="w-full rounded-full bg-rose-600 px-6 py-3 font-bold text-white hover:bg-rose-700 disabled:opacity-50">
              {pending ? "Envoi…" : "Envoyer le signalement"}
            </button>
          </KeepForm>
        )}
      </dialog>
    </div>
  );
}
