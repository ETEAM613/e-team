"use client";

import { useActionState } from "react";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import TaxInfoFields from "@/components/TaxInfoFields";
import { btn } from "@/components/ui";
import { saveMyTaxInfo } from "@/app/actions/receipts";
import type { TaxInfo } from "@/lib/cerfa";

export default function TaxInfoForm({ initial, defaultName }: { initial: TaxInfo | null; defaultName: { first: string; last: string } }) {
  const [state, action, pending] = useActionState(saveMyTaxInfo, undefined);
  return (
    <KeepForm action={action} invalid={state?.field} message={state?.error} className="mt-4 space-y-4">
      <TaxInfoFields initial={initial} defaultName={defaultName} />
      <FormError state={state} />
      <button disabled={pending} className={btn.primary}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
    </KeepForm>
  );
}
