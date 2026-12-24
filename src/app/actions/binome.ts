"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { pauseBinome, reportBinome, saveBinome } from "@/lib/server/binome";
import { execute } from "@/lib/server/db";
import type { FormState } from "./auth";

/** Publier ou modifier sa demande de binôme. */
export async function publishBinome(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/binome");
  const text = (k: string) => String(formData.get(k) ?? "");
  const r = await saveBinome(user, { subject: text("subject"), level: text("level"), moments: formData.getAll("moments").map(String), text: text("text") });
  return "code" in r ? { error: r.error, field: r.field } : { ok: "Votre demande est en ligne." };
}

export async function setBinomePaused(paused: boolean) {
  await pauseBinome((await requireUser("/binome")).id, paused);
}

export async function reportBinomeRequest(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/binome");
  const text = (k: string) => String(formData.get(k) ?? "");
  const r = await reportBinome(user, { id: text("id"), reason: text("reason"), details: text("details"), block: !!formData.get("block") });
  return "code" in r ? { error: r.error } : { ok: "Merci. L'équipe e-team est prévenue et va regarder." };
}

/** L'équipe retire une demande, ou la remet en ligne. */
export async function setBinomeRemoved(id: string, removed: boolean) {
  await requireAdmin();
  await execute("UPDATE binome_requests SET status = ? WHERE id = ?", [removed ? "removed" : "open", id]);
  revalidatePath("/admin/signalements");
  revalidatePath("/binome");
}
