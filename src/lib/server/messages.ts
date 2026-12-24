import "server-only";
import { execute, query } from "./db";
import { migrate } from "./migrate";
import { toTeacher, type TeacherRow } from "./teachers";
import type { CurrentUser } from "./auth";
import { blockState } from "./safety";

// Messagerie élève/parent ↔ enseignant, et entre binômes (conversations.peer_id à la place de l'enseignant). Toutes les vérifications d'accès sont faites ici.

export type ConversationSummary = {
  id: string;
  otherName: string;
  gradient: string;
  teacherSlug: string;
  lastBody: string | null;
  lastAt: Date;
  unread: number;
  iAmStudent: boolean;
  /** Conversation avec l'équipe e-team : ni fiche, ni blocage, ni signalement. */
  team: boolean;
  /** Où en est le dernier message, s'il est de moi. */
  lastState: MessageState | null;
};

/** Envoyé ; reçu (l'autre personne est passée sur e-team depuis) ; vu (elle a ouvert la conversation). */
export type MessageState = "sent" | "delivered" | "read";
const stateOf = (m: { read_at: Date | null; delivered_at: Date | null }): MessageState => (m.read_at ? "read" : m.delivered_at ? "delivered" : "sent");

/** Nom affiché quand c'est l'équipe qui écrit (conversations.team_for, voir team-chat.ts). */
export const TEAM_CHAT = "L'équipe e-team";

/** Entre binômes : le prénom et l'initiale du nom. */
const peerName = (first: string, last: string | null, gone: Date | null) => (gone ? "Compte supprimé" : `${first} ${last ? `${last[0].toUpperCase()}.` : ""}`.trim());

export type ThreadMessage = { id: string; mine: boolean; body: string; createdAt: Date; state: MessageState };

/**
 * Un élève peut écrire à un enseignant validé du même genre que lui.
 * Un parent peut aussi écrire à un enseignant qui accepte le genre de l'un de ses enfants.
 */
export async function canMessageTeacher(user: CurrentUser, row: TeacherRow): Promise<boolean> {
  if (row.status !== "approved" || !row.user_id || row.user_id === user.id) return false;
  if (!!row.is_test !== user.isTest || (await blockState(user.id, row.user_id))) return false;
  const t = toTeacher(row);
  if (t.gender === user.gender && t.accepts.includes(user.gender)) return true;
  const kids = await query<{ gender: "garcon" | "fille" }>("SELECT gender FROM children WHERE parent_id = ?", [user.id]);
  return kids.some((k) => t.accepts.includes(k.gender));
}

export async function getTeacherRowBySlug(slug: string): Promise<TeacherRow | null> {
  await migrate();
  const rows = await query<TeacherRow>("SELECT * FROM teacher_profiles WHERE slug = ?", [slug]);
  return rows[0] ?? null;
}

/** Conversations de l'utilisateur : côté élève, ou côté enseignant s'il a un profil. */
export async function listConversations(user: CurrentUser): Promise<ConversationSummary[]> {
  await migrate();
  await unreadCount(user.id); // les messages arrivés sont « reçus »
  const rows = await query<{
    id: string;
    student_id: string;
    student_first: string;
    student_last: string;
    student_gone: Date | null;
    teacher_name: string | null;
    peer_first: string | null;
    peer_last: string | null;
    peer_gone: Date | null;
    teacher_user: string | null;
    gradient: string | null;
    slug: string | null;
    team_for: string | null;
    last_message_at: Date;
    last_body: string | null;
    last_sender: string | null;
    read_at: Date | null;
    delivered_at: Date | null;
    unread: number;
  }>(
    `SELECT c.id, c.student_id, u.first_name AS student_first, u.last_name AS student_last, u.deleted_at AS student_gone,
            p.first_name AS peer_first, p.last_name AS peer_last, p.deleted_at AS peer_gone, t.display_name AS teacher_name, t.user_id AS teacher_user, t.gradient, t.slug, c.team_for, c.last_message_at,
            l.body AS last_body, l.sender_id AS last_sender, l.read_at, l.delivered_at,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id <> ? AND m.read_at IS NULL) AS unread
       FROM conversations c
       LEFT JOIN teacher_profiles t ON t.id = c.teacher_profile_id
       LEFT JOIN users p ON p.id = c.peer_id
       JOIN users u ON u.id = c.student_id
       LEFT JOIN messages l ON l.id = (SELECT m.id FROM messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1)
      WHERE c.student_id = ? OR t.user_id = ? OR c.peer_id = ?
      ORDER BY c.last_message_at DESC`,
    [user.id, user.id, user.id, user.id],
  );
  return rows.map((r) => {
    const iAmStudent = r.student_id === user.id;
    return {
      id: r.id,
      team: !!r.team_for,
      otherName: r.team_for
        ? TEAM_CHAT
        : r.peer_first
        ? iAmStudent ? peerName(r.peer_first, r.peer_last, r.peer_gone) : peerName(r.student_first, r.student_last, r.student_gone)
        : iAmStudent ? (r.teacher_name ?? "") : `${r.student_first} ${r.student_last}`,
      gradient: r.team_for ? "from-brand-500 to-indigo-700" : iAmStudent && r.gradient ? r.gradient : "from-slate-400 to-slate-600",
      teacherSlug: r.slug ?? "",
      lastBody: r.last_body,
      lastAt: new Date(r.last_message_at),
      unread: Number(r.unread),
      iAmStudent,
      lastState: r.last_sender === user.id ? stateOf(r) : null,
    };
  });
}

/** Une conversation, seulement si l'utilisateur en fait partie. `teacher_user` : l'enseignant, ou le binôme. */
export async function getConversationForUser(user: CurrentUser, conversationId: string) {
  await migrate();
  const rows = await query<{ id: string; student_id: string; teacher_user: string | null }>(
    `SELECT c.id, c.student_id, COALESCE(t.user_id, c.peer_id) AS teacher_user
       FROM conversations c LEFT JOIN teacher_profiles t ON t.id = c.teacher_profile_id
      WHERE c.id = ?`,
    [conversationId],
  );
  const c = rows[0];
  if (!c || (c.student_id !== user.id && c.teacher_user !== user.id)) return null;
  return c;
}

export async function getThread(user: { id: string }, conversationId: string): Promise<ThreadMessage[]> {
  const rows = await query<{ id: string; sender_id: string; body: string; created_at: Date; read_at: Date | null; delivered_at: Date | null }>(
    "SELECT id, sender_id, body, created_at, read_at, delivered_at FROM messages WHERE conversation_id = ? ORDER BY created_at",
    [conversationId],
  );
  return rows.map((m) => ({ id: m.id, mine: m.sender_id === user.id, body: m.body, createdAt: new Date(m.created_at), state: stateOf(m) }));
}

/** Messages non lus. La personne est là : ce qui vient d'arriver passe à « reçu ». */
export async function unreadCount(userId: string): Promise<number> {
  const from = `messages m
       JOIN conversations c ON c.id = m.conversation_id
       LEFT JOIN teacher_profiles t ON t.id = c.teacher_profile_id`;
  const mine = "(c.student_id = ? OR t.user_id = ? OR c.peer_id = ?) AND m.sender_id <> ? AND m.read_at IS NULL";
  const me = [userId, userId, userId, userId];
  const [r] = await query<{ n: number; fresh: number | null }>(`SELECT COUNT(*) AS n, SUM(m.delivered_at IS NULL) AS fresh FROM ${from} WHERE ${mine}`, me);
  if (Number(r?.fresh ?? 0) > 0) await execute(`UPDATE ${from} SET m.delivered_at = UTC_TIMESTAMP() WHERE ${mine} AND m.delivered_at IS NULL`, me);
  return Number(r?.n ?? 0);
}
