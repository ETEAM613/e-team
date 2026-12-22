"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { reportChat, setBlock } from "@/lib/server/chat";
import { execute } from "@/lib/server/db";
import type { FormState } from "./auth";

/** Bloquer (ou débloquer) l'autre personne d'une conversation. */
export async function setBlocked(conversationId: string, on: boolean) {
  await setBlock(await requireUser("/messages"), conversationId, on);
}

/** Signaler l'autre personne d'une conversation. */
export async function reportConversation(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/messages");
  const text = (k: string) => String(formData.get(k) ?? "");
  const r = await reportChat(user, { conversationId: text("conversationId"), reason: text("reason"), details: text("details"), block: !!formData.get("block") });
  return "code" in r ? { error: r.error } : { ok: "Merci. L'équipe e-team est prévenue et va regarder." };
}

export async function setReportHandled(id: string, handled: boolean) {
  await requireAdmin();
  await execute("UPDATE message_reports SET handled = ? WHERE id = ?", [handled ? 1 : 0, id]);
  revalidatePath("/admin/signalements");
  revalidatePath("/admin");
}
