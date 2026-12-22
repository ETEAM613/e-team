"use client";

import { useActionState } from "react";
import { createTestAccounts, type TestAccountsState } from "@/app/actions/delete-account";
import { btn } from "@/components/ui";

export default function TestAccounts({ exists }: { exists: boolean }) {
  const [state, action, pending] = useActionState<TestAccountsState>(createTestAccounts, undefined);
  return (
    <>
      <form action={action} className="mt-6">
        <button disabled={pending} className={btn.primary}>{pending ? "Préparation…" : exists ? "Créer de nouveaux mots de passe" : "Créer les comptes"}</button>
      </form>
      {state && (
        <div className="mt-6 space-y-4 rounded-[1.5rem] border border-emerald-200 bg-emerald-50 p-6">
          <p className="font-bold text-emerald-900">C&apos;est prêt. Notez ces mots de passe maintenant : ils ne seront plus affichés.</p>
          {([["Élève", state.student], ["Enseignant", state.teacher]] as const).map(([l, a]) => (
            <p key={l} className="text-sm"><b>{l}</b><br />E-mail : <code>{a.email}</code><br />Mot de passe : <code>{a.password}</code></p>
          ))}
        </div>
      )}
    </>
  );
}
