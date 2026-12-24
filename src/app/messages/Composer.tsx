"use client";

import { useActionState, useEffect, useRef } from "react";
import KeepForm from "@/components/KeepForm";
import { SendHorizontal } from "lucide-react";
import { sendMessage } from "@/app/actions/messages";

export default function Composer({ conversationId, teacher, binome = "", send = sendMessage }: { conversationId: string; teacher: string; binome?: string; send?: typeof sendMessage }) {
  const [state, action, pending] = useActionState(send, undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  // La case grandit avec le texte (jusqu'à 5 lignes environ), comme sur WhatsApp
  const grow = () => {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  };

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      grow();
      areaRef.current?.focus();
    }
  }, [state]);

  return (
    <KeepForm ref={formRef} action={action} className="shrink-0 border-t border-line bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 lg:p-3">
      <input type="hidden" name="conversationId" value={conversationId} />
      <input type="hidden" name="teacher" value={teacher} />
      <input type="hidden" name="binome" value={binome} />
      {state?.error && <p className="mb-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{state.error}</p>}
      <div className="flex items-end gap-2">
        <textarea
          ref={areaRef}
          name="body"
          required
          rows={1}
          onInput={grow}
          maxLength={2000}
          placeholder="Écrivez votre message…"
          className="max-h-36 min-h-12 flex-1 resize-none rounded-3xl border border-line bg-surface px-4 py-3 text-base leading-snug outline-none focus:border-brand-500 focus:bg-white"
          onKeyDown={(e) => {
            // Sur ordinateur : Entrée pour envoyer, Maj+Entrée pour aller à la ligne.
            // Sur téléphone, Entrée va à la ligne et on envoie avec le bouton.
            if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(pointer: fine)").matches) {
              e.preventDefault();
              formRef.current?.requestSubmit();
            }
          }}
        />
        <button
          disabled={pending}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-500 text-white shadow-lg shadow-brand-500/30 transition hover:bg-brand-600 disabled:opacity-50"
          aria-label="Envoyer"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </div>
    </KeepForm>
  );
}
