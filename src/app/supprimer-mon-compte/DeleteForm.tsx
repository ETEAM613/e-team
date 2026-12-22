"use client";

import { useActionState } from "react";
import KeepForm from "@/components/KeepForm";
import { deleteMyAccount } from "@/app/actions/delete-account";
import { input } from "@/components/ui";

export default function DeleteForm() {
  const [state, action, pending] = useActionState(deleteMyAccount, undefined);
  return (
    <KeepForm action={action} className="mt-6 space-y-4">
      <label className="block">
        <span className="mb-1 block text-sm font-bold">Votre mot de passe</span>
        <input type="password" name="password" required autoComplete="current-password" className={input} />
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="sure" required className="mt-1 accent-rose-600" />
        <span>Je comprends que la suppression est définitive.</span>
      </label>
      {state?.error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{state.error}</p>}
      <button disabled={pending} className="w-full rounded-full bg-rose-600 px-6 py-3.5 font-bold text-white transition hover:bg-rose-700 disabled:opacity-50">
        {pending ? "Suppression…" : "Supprimer définitivement mon compte"}
      </button>
    </KeepForm>
  );
}
