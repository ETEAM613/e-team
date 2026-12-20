"use client";

import { useActionState } from "react";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import TaxInfoFields from "@/components/TaxInfoFields";
import { btn } from "@/components/ui";
import { saveReceiptInfo } from "@/app/actions/receipts";
import type { TaxInfo } from "@/lib/cerfa";

export default function ReceiptInfoForm({ token, initial, defaultName }: { token: string; initial: TaxInfo | null; defaultName: { first: string; last: string } }) {
  const [state, action, pending] = useActionState(saveReceiptInfo.bind(null, token), undefined);
  if (state?.ok) return <p className="rounded-2xl bg-emerald-50 p-5 font-bold text-emerald-800 ring-1 ring-emerald-200">{state.ok}</p>;
  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className="space-y-5">
      <TaxInfoFields initial={initial} defaultName={defaultName} />
      <FormError state={state} />
      <button disabled={pending} className={btn.primary}>{pending ? "Envoi…" : "Recevoir mon reçu fiscal"}</button>
    </KeepForm>
  );
}
