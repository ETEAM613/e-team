"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { acceptVideoTerms } from "@/app/actions/video";
import FormError from "@/components/FormError";
import KeepForm from "@/components/KeepForm";
import { btn } from "@/components/ui";
import { VIDEO_TERMS } from "@/lib/video-terms";

/** Case à cocher une seule fois, avant d'entrer dans une salle vidéo. */
export default function VideoTerms({ path }: { path: string }) {
  const [state, action, pending] = useActionState(acceptVideoTerms.bind(null, path), undefined);
  const t = VIDEO_TERMS.vous;
  return (
    <KeepForm action={action} className="mb-6 mt-6 space-y-4 rounded-[2rem] border-2 border-brand-300 bg-white p-6 sm:p-8">
      <h2 className="flex items-center gap-2 text-2xl font-extrabold"><ShieldCheck className="h-7 w-7 shrink-0 text-brand-600" /> {t.title}</h2>
      <p>{t.text}</p>
      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-surface p-4 font-semibold">
        <input type="checkbox" name="ok" className="mt-0.5 h-6 w-6 shrink-0 accent-brand-600" />
        <span>{t.check}</span>
      </label>
      <FormError state={state} />
      <div className="flex flex-wrap items-center gap-4">
        <button disabled={pending} className={btn.primary}>Entrer dans le cours</button>
        <Link href="/conditions" target="_blank" className="text-sm font-bold text-brand-700 underline">Lire les conditions générales</Link>
      </div>
    </KeepForm>
  );
}
