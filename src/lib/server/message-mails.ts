import "server-only";
import { execute, query } from "./db";
import { adminEmails, notify, siteUrl } from "./mail";
import { TEAM_CHAT } from "./messages";
import { blockState } from "./safety";

// L'e-mail « nouveau message » : jamais pendant une discussion.
//  - on attend 1 minute : si le message est ouvert entre-temps, rien ne part ;
//  - si la personne est en ligne sur e-team, elle voit la pastille : on attend 5 minutes ;
//  - ensuite, un seul e-mail par conversation, quel que soit le nombre de messages, jusqu'à ce qu'elle les lise (ou jusqu'au lendemain).
const WAIT = 60;
const WAIT_ONLINE = 300;
/** Sans signe de vie depuis ce nombre de secondes, la personne n'est plus en ligne (le site et l'application font signe toutes les 30 s). */
const AWAY = 75;

const g = globalThis as unknown as { __eteamMailing?: boolean };

export async function sendUnreadMails() {
  if (g.__eteamMailing) return;
  g.__eteamMailing = true;
  try {
    await run();
  } finally {
    g.__eteamMailing = false;
  }
}

async function run() {
  const chats = await query<{ conversation_id: string; sender_id: string; sender: string; to_id: string; email: string; to_name: string; status: string }>(
    `SELECT m.conversation_id, m.sender_id, IF(c.team_for IS NULL, s.first_name, ?) AS sender, r.id AS to_id, r.email, r.first_name AS to_name, r.status
       FROM messages m
       JOIN conversations c ON c.id = m.conversation_id
       LEFT JOIN teacher_profiles t ON t.id = c.teacher_profile_id
       JOIN users s ON s.id = m.sender_id
       JOIN users r ON r.id = IF(m.sender_id = c.student_id, COALESCE(t.user_id, c.peer_id), c.student_id)
      WHERE m.mailed_at IS NULL AND m.read_at IS NULL AND m.created_at > UTC_TIMESTAMP() - INTERVAL 2 DAY
      GROUP BY m.conversation_id, m.sender_id, s.first_name, r.id, r.email, r.first_name, r.status, r.last_seen_at, c.team_for
     HAVING MIN(m.created_at) <= UTC_TIMESTAMP() - INTERVAL ${WAIT} SECOND
        AND (r.last_seen_at IS NULL OR r.last_seen_at <= UTC_TIMESTAMP() - INTERVAL ${AWAY} SECOND
             OR MIN(m.created_at) <= UTC_TIMESTAMP() - INTERVAL ${WAIT_ONLINE} SECOND)
      LIMIT 100`,
    [TEAM_CHAT],
  );
  for (const c of chats) {
    const key = [c.conversation_id, c.sender_id];
    const [{ told }] = await query<{ told: number }>("SELECT COUNT(*) AS told FROM messages WHERE conversation_id = ? AND sender_id = ? AND read_at IS NULL AND mailed_at > UTC_TIMESTAMP() - INTERVAL 1 DAY", key);
    const waiting = await query<{ body: string }>("SELECT body FROM messages WHERE conversation_id = ? AND sender_id = ? AND read_at IS NULL AND mailed_at IS NULL ORDER BY created_at", key);
    // On réserve d'abord : le même message ne donne jamais deux e-mails
    const claimed = await execute("UPDATE messages SET mailed_at = UTC_TIMESTAMP() WHERE conversation_id = ? AND sender_id = ? AND read_at IS NULL AND mailed_at IS NULL", key);
    if (!claimed.affectedRows || !waiting.length || Number(told) > 0 || c.status !== "active" || (await blockState(c.to_id, c.sender_id))) continue;
    const n = waiting.length;
    const shown = waiting.slice(-3).map((m) => `« ${m.body.slice(0, 300)}${m.body.length > 300 ? "…" : ""} »`);
    await notify(
      c.email,
      n > 1 ? `${n} nouveaux messages de ${c.sender} sur e-team` : `Nouveau message de ${c.sender} sur e-team`,
      `Bonjour ${c.to_name},\n\n${c.sender} vous a écrit${n > 1 ? ` ${n} messages` : ""} :\n\n${n > shown.length ? "…\n\n" : ""}${shown.join("\n\n")}\n\nRépondre :\n${siteUrl()}/messages?c=${c.conversation_id}\n\nL'équipe e-team`,
    );
  }

  // Réponses à l'équipe : un e-mail aux administrateurs, un seul tant qu'elles ne sont pas lues
  const replies = await query<{ id: string; user_id: string; name: string }>(
    `SELECT c.id, u.id AS user_id, CONCAT(u.first_name, ' ', u.last_name) AS name
       FROM messages m JOIN conversations c ON c.id = m.conversation_id JOIN users u ON u.id = c.team_for
      WHERE m.sender_id = c.team_for AND m.mailed_at IS NULL AND m.read_at IS NULL AND m.created_at > UTC_TIMESTAMP() - INTERVAL 2 DAY
      GROUP BY c.id, u.id, u.first_name, u.last_name HAVING MIN(m.created_at) <= UTC_TIMESTAMP() - INTERVAL ${WAIT} SECOND LIMIT 100`,
  );
  for (const r of replies) {
    const key = [r.id, r.user_id];
    const [{ told }] = await query<{ told: number }>("SELECT COUNT(*) AS told FROM messages WHERE conversation_id = ? AND sender_id = ? AND read_at IS NULL AND mailed_at > UTC_TIMESTAMP() - INTERVAL 1 DAY", key);
    const claimed = await execute("UPDATE messages SET mailed_at = UTC_TIMESTAMP() WHERE conversation_id = ? AND sender_id = ? AND read_at IS NULL AND mailed_at IS NULL", key);
    if (claimed.affectedRows && !Number(told)) await notify(adminEmails(), `${r.name} a répondu à l'équipe`, `${r.name} vous a écrit dans la messagerie e-team.\n\nLire et répondre :\n${siteUrl()}/admin/messagerie/${r.user_id}`);
  }
}
