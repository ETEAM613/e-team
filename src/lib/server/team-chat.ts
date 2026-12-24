import "server-only";
import { randomUUID } from "node:crypto";
import type { CurrentUser } from "./auth";
import { isWatching } from "./chat";
import { execute, query } from "./db";
import { no, type Fail } from "./fail";
import { getThread, TEAM_CHAT } from "./messages";
import { migrate } from "./migrate";
import { push } from "./push";

// L'équipe écrit à une personne dans sa messagerie. Une seule conversation par personne (conversations.team_for) :
// elle la voit au nom de « L'équipe e-team », quel que soit l'administrateur qui écrit, et peut répondre.

const MAX = 2000;

const chatId = async (userId: string) => (await query<{ id: string }>("SELECT id FROM conversations WHERE team_for = ?", [userId]))[0]?.id ?? null;

export async function writeAsTeam(admin: CurrentUser, userId: string, text: string): Promise<{ id: string } | Fail> {
  await migrate();
  const body = text.trim();
  if (!body) return no("empty", "Écrivez un message.");
  if (body.length > MAX) return no("long", `Message trop long (${MAX} caractères maximum).`);
  const [u] = await query<{ role: string; status: string }>("SELECT role, status FROM users WHERE id = ? AND deleted_at IS NULL", [userId]);
  if (!u) return no("gone", "Cette personne n'existe plus.");
  if (u.role === "admin") return no("admin", "Cette personne fait partie de l'équipe.");
  if (u.status !== "active") return no("suspended", "Ce compte est suspendu : la personne ne peut pas ouvrir sa messagerie. Envoyez-lui un e-mail depuis sa fiche.");
  // Deux envois en même temps : la conversation reste unique
  await execute("INSERT IGNORE INTO conversations (id, student_id, team_for) VALUES (?, ?, ?)", [randomUUID(), userId, userId]);
  const id = (await chatId(userId))!;
  const [{ pending }] = await query<{ pending: number }>("SELECT COUNT(*) AS pending FROM messages WHERE conversation_id = ? AND sender_id <> ? AND read_at IS NULL", [id, userId]);
  await execute("INSERT INTO messages (id, conversation_id, sender_id, body) VALUES (?, ?, ?, ?)", [randomUUID(), id, admin.id, body]);
  await execute("UPDATE conversations SET last_message_at = UTC_TIMESTAMP() WHERE id = ?", [id]);
  if (Number(pending) === 0 && !isWatching(userId, id)) push([userId], { title: `Nouveau message de ${TEAM_CHAT}`, body: "Ouvre l'application pour le lire.", path: `/messages/${id}` });
  return { id };
}

/** La conversation avec une personne, vue par l'équipe ; ses réponses deviennent « lues ». */
export async function teamThread(userId: string) {
  await migrate();
  const id = await chatId(userId);
  if (!id) return [];
  await execute("UPDATE messages SET read_at = UTC_TIMESTAMP(), delivered_at = COALESCE(delivered_at, UTC_TIMESTAMP()) WHERE conversation_id = ? AND sender_id = ? AND read_at IS NULL", [id, userId]);
  return (await getThread({ id: userId }, id)).slice(-300).map((m) => ({ ...m, mine: !m.mine }));
}

export type TeamChat = { userId: string; name: string; last: string; fromTeam: boolean; at: Date; unread: number };

/** Toutes les conversations de l'équipe, les réponses non lues d'abord. */
export async function teamChats(): Promise<TeamChat[]> {
  await migrate();
  await execute("UPDATE messages m JOIN conversations c ON c.id = m.conversation_id SET m.delivered_at = UTC_TIMESTAMP() WHERE m.sender_id = c.team_for AND m.delivered_at IS NULL");
  const rows = await query<{ id: string; first_name: string; last_name: string; body: string | null; sender_id: string | null; last_message_at: Date; unread: number }>(
    `SELECT u.id, u.first_name, u.last_name, l.body, l.sender_id, c.last_message_at,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id = c.team_for AND m.read_at IS NULL) AS unread
       FROM conversations c JOIN users u ON u.id = c.team_for
       LEFT JOIN messages l ON l.id = (SELECT m.id FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1)
      ORDER BY unread > 0 DESC, c.last_message_at DESC LIMIT 200`,
  );
  return rows.map((r) => ({ userId: r.id, name: `${r.first_name} ${r.last_name}`, last: r.body ?? "", fromTeam: r.sender_id !== r.id, at: new Date(r.last_message_at), unread: Number(r.unread) }));
}
