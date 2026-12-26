"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "./auth";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import {
  DONOR_LOCKED,
  donationByReceiptToken,
  emailReceipt,
  issuePendingReceipts,
  ownsDonorFile,
  readTaxInfo,
  saveTaxInfo,
  setSignature,
} from "@/lib/server/receipts";

/** Le donateur complète son adresse depuis le lien reçu par e-mail : ses reçus partent aussitôt. */
export async function saveReceiptInfo(token: string, _: FormState, formData: FormData): Promise<FormState> {
  const d = await donationByReceiptToken(token);
  if (!d) return { error: "Ce lien n'est plus valable. Écrivez-nous et nous vous enverrons votre reçu." };
  const tax = readTaxInfo(formData);
  if ("error" in tax) return { error: tax.error, field: tax.field };
  await saveTaxInfo(d.email, tax.info);
  const n = await issuePendingReceipts(d.email);
  revalidatePath(`/recu-fiscal/${token}`);
  return { ok: n > 0 ? `Merci ! ${n > 1 ? `Vos ${n} reçus fiscaux vous ont été envoyés` : "Votre reçu fiscal vous a été envoyé"} par e-mail.` : "Merci ! Vos coordonnées sont enregistrées : votre reçu fiscal vous sera envoyé par e-mail très bientôt." };
}

/** Parrain / donateur connecté : ses coordonnées pour les reçus fiscaux. */
export async function saveMyTaxInfo(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/mon-engagement");
  const tax = readTaxInfo(formData);
  if ("error" in tax) return { error: tax.error, field: tax.field };
  if (!(await ownsDonorFile(user))) return { error: DONOR_LOCKED };
  await saveTaxInfo(user.email, tax.info);
  const n = await issuePendingReceipts(user.email);
  revalidatePath("/mon-engagement");
  return { ok: n > 0 ? `Enregistré. ${n > 1 ? `${n} reçus fiscaux vous ont été envoyés` : "Un reçu fiscal vous a été envoyé"} par e-mail.` : "Coordonnées enregistrées pour vos reçus fiscaux." };
}

/* ---------- Administration ---------- */

const SIGNATURE_RE = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/;

export async function adminSaveSignature(dataUrl: string | null): Promise<{ ok: boolean; issued?: number; error?: string }> {
  await requireAdmin();
  if (dataUrl !== null && (!SIGNATURE_RE.test(dataUrl) || dataUrl.length > 400_000)) return { ok: false, error: "Signature invalide." };
  await setSignature(dataUrl);
  const issued = dataUrl ? await issuePendingReceipts() : 0;
  revalidatePath("/admin", "layout");
  return { ok: true, issued };
}

export async function adminResendReceipt(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const [r] = await query<{ id: string }>("SELECT id FROM tax_receipts WHERE id = ?", [id]);
  if (r) await emailReceipt(r.id);
  revalidatePath("/admin", "layout");
}

export async function adminIssuePending() {
  await requireAdmin();
  await issuePendingReceipts();
  revalidatePath("/admin", "layout");
}
