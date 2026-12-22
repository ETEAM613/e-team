"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { adminEmails, notify, siteUrl } from "@/lib/server/mail";
import { getConversationForUser } from "@/lib/server/messages";
import { REPORT_REASONS } from "@/lib/site";
import type { FormState } from "./auth";

async function otherIn(conversationId: string) {
  const user = await requireUser("/messages");
  const conv = await getConversationForUser(user, conversationId);
  if (!conv) return null;
  const otherId = conv.student_id === user.id ? conv.teacher_user : conv.student_id;
  return otherId ? { user, otherId } : null;
}

/** Bloquer (ou débloquer) l'autre personne d'une conversation. */
export async function setBlocked(conversationId: string, on: boolean) {
  const c = await otherIn(conversationId);
  if (!c) return;
  if (on) await execute("INSERT IGNORE INTO user_blocks (blocker_id, blocked_id) VALUES (?, ?)", [c.user.id, c.otherId]);
  else await execute("DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?", [c.user.id, c.otherId]);
  revalidatePath("/messages");
}

/** Signaler l'autre personne : l'équipe reçoit la conversation récente et est prévenue par e-mail. */
export async function reportConversation(_: FormState, formData: FormData): Promise<FormState> {
  const conversationId = String(formData.get("conversationId") ?? "");
  const c = await otherIn(conversationId);
  if (!c) return { error: "Conversation introuvable." };
  const reason = String(formData.get("reason") ?? "");
  if (!REPORT_REASONS.includes(reason)) return { error: "Choisissez une raison." };
  const details = String(formData.get("details") ?? "").trim().slice(0, 1000);

  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM message_reports WHERE reporter_id = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY", [c.user.id]);
  if (Number(n) >= 10) return { error: "Vous avez déjà envoyé plusieurs signalements aujourd'hui. L'équipe les examine." };

  // Copie des derniers messages : elle reste lisible même si l'autre personne supprime son compte
  const last = await query<{ sender_id: string; body: string; created_at: Date }>(
    "SELECT sender_id, body, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 20",
    [conversationId],
  );
  const names = await query<{ id: string; first_name: string; last_name: string }>("SELECT id, first_name, last_name FROM users WHERE id IN (?, ?)", [c.user.id, c.otherId]);
  const nameOf = (id: string) => {
    const p = names.find((x) => x.id === id);
    return p ? `${p.first_name} ${p.last_name}` : "?";
  };
  const excerpt = last
    .reverse()
    .map((m) => `${nameOf(m.sender_id)} : ${m.body}`)
    .join("\n")
    .slice(-15000);

  await execute(
    "INSERT INTO message_reports (id, reporter_id, reported_id, reporter_name, reported_name, conversation_id, reason, details, excerpt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [randomUUID(), c.user.id, c.otherId, nameOf(c.user.id), nameOf(c.otherId), conversationId, reason, details, excerpt],
  );
  if (formData.get("block")) await execute("INSERT IGNORE INTO user_blocks (blocker_id, blocked_id) VALUES (?, ?)", [c.user.id, c.otherId]);
  await notify(
    adminEmails(),
    `🚩 Signalement : ${reason}`,
    `${nameOf(c.user.id)} a signalé ${nameOf(c.otherId)}.\n\nRaison : ${reason}${details ? `\n\n${details}` : ""}\n\nVoir la conversation et décider :\n${siteUrl()}/admin/signalements`,
  );
  revalidatePath("/messages");
  revalidatePath("/admin");
  return { ok: "Merci. L'équipe e-team est prévenue et va regarder." };
}

export async function setReportHandled(id: string, handled: boolean) {
  await requireAdmin();
  await execute("UPDATE message_reports SET handled = ? WHERE id = ?", [handled ? 1 : 0, id]);
  revalidatePath("/admin/signalements");
  revalidatePath("/admin");
}
