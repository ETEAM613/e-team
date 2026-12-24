import "server-only";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { CurrentUser } from "./auth";
import { startBinomeChat } from "./binome";
import { execute, query } from "./db";
import { no, type Fail } from "./fail";
import { adminEmails, notify, siteUrl } from "./mail";
import { pushTeam } from "./push-team";
import { canMessageTeacher, getConversationForUser, getTeacherRowBySlug } from "./messages";
import { push } from "./push";
import { blockState, hasInsult, INSULT_MESSAGE } from "./safety";
import { REPORT_REASONS } from "@/lib/site";

// Écrire, bloquer et signaler : mêmes règles pour le site et pour l'application mobile.

const MAX = 2000;

/** Peut-on ouvrir une conversation avec cet enseignant ? Renvoie sa fiche, ou la raison du refus. */
export async function openChatWith(user: CurrentUser, slug: string) {
  const row = await getTeacherRowBySlug(slug);
  if (!row) return no("no_teacher", "Enseignant introuvable.");
  const [existing] = await query<{ id: string }>("SELECT id FROM conversations WHERE student_id = ? AND teacher_profile_id = ?", [user.id, row.id]);
  if (existing) return { row, conversationId: existing.id };
  if (!row.user_id) return no("demo", "Ce profil est une démonstration : il ne reçoit pas de messages.");
  if (!(await canMessageTeacher(user, row))) return no("denied", "Vous ne pouvez pas écrire à cet enseignant.");
  return { row, conversationId: null };
}

export async function sendChat(user: CurrentUser, input: { conversationId: string; teacher: string; /** Demande de binôme à laquelle on répond. */ binome?: string; body: string }): Promise<{ id: string } | Fail> {
  const body = input.body.trim();
  if (!body) return no("empty", "Écrivez un message.");
  if (body.length > MAX) return no("long", `Message trop long (${MAX} caractères maximum).`);
  if (hasInsult(body)) return no("insult", INSULT_MESSAGE);

  let conversationId = input.conversationId;
  if (!conversationId && input.binome) {
    const chat = await startBinomeChat(user, input.binome);
    if ("code" in chat) return chat;
    conversationId = chat.id;
  }
  if (!conversationId) {
    // Premier message à un enseignant : on vérifie qu'il a le droit de lui écrire.
    const chat = await openChatWith(user, input.teacher);
    if ("code" in chat) return chat;
    if (!(await canMessageTeacher(user, chat.row))) return no("denied", "Vous ne pouvez pas écrire à cet enseignant.");
    conversationId = chat.conversationId ?? randomUUID();
    if (!chat.conversationId) {
      await execute("INSERT INTO conversations (id, student_id, teacher_profile_id) VALUES (?, ?, ?)", [conversationId, user.id, chat.row.id]);
    }
  }

  const conv = await getConversationForUser(user, conversationId);
  if (!conv) return no("no_chat", "Conversation introuvable.");

  // Destinataire : l'autre personne de la conversation
  const recipientId = conv.student_id === user.id ? conv.teacher_user : conv.student_id;
  if (await blockState(user.id, recipientId)) return no("blocked", "Vous ne pouvez plus écrire dans cette conversation.");
  const [{ pending }] = await query<{ pending: number }>(
    "SELECT COUNT(*) AS pending FROM messages WHERE conversation_id = ? AND sender_id = ? AND read_at IS NULL",
    [conversationId, user.id],
  );

  await execute("INSERT INTO messages (id, conversation_id, sender_id, body) VALUES (?, ?, ?, ?)", [randomUUID(), conversationId, user.id, body]);
  await execute("UPDATE conversations SET last_message_at = UTC_TIMESTAMP() WHERE id = ?", [conversationId]);

  // Une notification sur le téléphone pour le premier message non lu, sauf si la personne a la conversation sous les yeux.
  // L'e-mail part plus tard, et seulement si le message n'a pas été ouvert (voir message-mails.ts).
  if (recipientId && Number(pending) === 0 && !isWatching(recipientId, conversationId)) {
    push([recipientId], { title: `Nouveau message de ${user.firstName}`, body: "Ouvre l'application pour le lire.", path: `/messages/${conversationId}` });
  }
  // Réponse à l'équipe : toute l'équipe est prévenue
  if (!recipientId && conv.student_id === user.id && Number(pending) === 0) pushTeam(`${user.firstName} ${user.lastName} a écrit à l'équipe`, `/admin/messagerie/${user.id}`, { body: "Touche pour lire et répondre.", test: user.isTest });
  revalidatePath("/messages");
  return { id: conversationId };
}

// Qui regarde quelle conversation en ce moment (l'écran ouvert se recharge toutes les quelques secondes)
const g = globalThis as unknown as { __eteamWatching?: Map<string, number> };
const watching = (g.__eteamWatching ??= new Map());
export const isWatching = (userId: string, conversationId: string) => Date.now() - (watching.get(`${userId}:${conversationId}`) ?? 0) < 20_000;

export async function markRead(user: CurrentUser, conversationId: string) {
  if (watching.size > 10_000) watching.clear();
  watching.set(`${user.id}:${conversationId}`, Date.now());
  await execute("UPDATE messages SET read_at = UTC_TIMESTAMP(), delivered_at = COALESCE(delivered_at, UTC_TIMESTAMP()) WHERE conversation_id = ? AND sender_id <> ? AND read_at IS NULL", [conversationId, user.id]);
}

/** L'autre personne d'une conversation dont on fait partie. */
async function otherIn(user: CurrentUser, conversationId: string) {
  const conv = await getConversationForUser(user, conversationId);
  if (!conv) return null;
  return conv.student_id === user.id ? conv.teacher_user : conv.student_id;
}

const block = (me: string, other: string) => execute("INSERT IGNORE INTO user_blocks (blocker_id, blocked_id) VALUES (?, ?)", [me, other]);

/** Bloquer (ou débloquer) l'autre personne d'une conversation. */
export async function setBlock(user: CurrentUser, conversationId: string, on: boolean) {
  const other = await otherIn(user, conversationId);
  if (!other) return false;
  if (on) await block(user.id, other);
  else await execute("DELETE FROM user_blocks WHERE blocker_id = ? AND blocked_id = ?", [user.id, other]);
  revalidatePath("/messages");
  return true;
}

/** Signaler l'autre personne : l'équipe reçoit la conversation récente et est prévenue par e-mail. */
export async function reportChat(user: CurrentUser, input: { conversationId: string; reason: string; details: string; block: boolean }): Promise<{ ok: true } | Fail> {
  const { conversationId, reason } = input;
  const other = await otherIn(user, conversationId);
  if (!other) return no("no_chat", "Conversation introuvable.");
  if (!REPORT_REASONS.includes(reason)) return no("reason", "Choisissez une raison.");
  const details = input.details.trim().slice(0, 1000);

  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM message_reports WHERE reporter_id = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY", [user.id]);
  if (Number(n) >= 10) return no("many_reports", "Vous avez déjà envoyé plusieurs signalements aujourd'hui. L'équipe les examine.");

  // Copie des derniers messages : elle reste lisible même si l'autre personne supprime son compte
  const last = await query<{ sender_id: string; body: string; created_at: Date }>(
    "SELECT sender_id, body, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 20",
    [conversationId],
  );
  const names = await query<{ id: string; first_name: string; last_name: string }>("SELECT id, first_name, last_name FROM users WHERE id IN (?, ?)", [user.id, other]);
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
    [randomUUID(), user.id, other, nameOf(user.id), nameOf(other), conversationId, reason, details, excerpt],
  );
  if (input.block) await block(user.id, other);
  pushTeam("Une conversation est signalée", "/admin/signalements");
  await notify(
    adminEmails(),
    `🚩 Signalement : ${reason}`,
    `${nameOf(user.id)} a signalé ${nameOf(other)}.\n\nRaison : ${reason}${details ? `\n\n${details}` : ""}\n\nVoir la conversation et décider :\n${siteUrl()}/admin/signalements`,
  );
  revalidatePath("/messages");
  revalidatePath("/admin", "layout");
  return { ok: true };
}
