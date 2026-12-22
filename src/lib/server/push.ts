import "server-only";
import { isTimezone } from "@/lib/time";
import { execute, query } from "./db";
import { holyWindows } from "./shabbat";

// Notifications de l'application mobile, envoyées par le service d'Expo (qui les remet à Apple et à Google).
// Règle : rien pendant Chabbat et les fêtes, là où se trouve la personne. L'e-mail part toujours, il attend dans la boîte.
// On n'écrit jamais le contenu d'un message : une notification se lit sur un écran verrouillé.

export type PushMessage = { title: string; body: string; /** Écran de l'application à ouvrir. */ path: string; /** Durée de vie en secondes. */ ttl?: number };

const TOKEN = /^Expo(nent)?PushToken\[[\w-]{10,80}\]$/;
const DAY = 86_400;

export const isPushToken = (v: string) => TOKEN.test(v);

/** Un appareil est lié à une session : la déconnexion (ou un nouveau mot de passe) arrête ses notifications. */
export async function registerDevice(userId: string, sessionHash: string, token: string, timezone: string) {
  await execute(
    `INSERT INTO push_devices (token, user_id, session_hash, timezone) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), session_hash = VALUES(session_hash), timezone = VALUES(timezone)`,
    [token, userId, sessionHash, isTimezone(timezone) ? timezone : null],
  );
}

export const removeDevice = (userId: string, token: string) => execute("DELETE FROM push_devices WHERE token = ? AND user_id = ?", [token, userId]);

/** Secondes avant le prochain Chabbat ou la prochaine fête ; 0 si on y est déjà. */
export function secondsBeforeHoly(zones: string[], now = Date.now()) {
  let left = 30 * DAY;
  for (const tz of new Set(zones))
    for (const w of holyWindows(tz, new Date(now), new Date(now + 9 * DAY * 1000))) if (w.end > now) left = Math.min(left, Math.max(0, Math.floor((w.start - now) / 1000)));
  return left;
}

/** Envoi « best effort », sans faire attendre la personne qui a déclenché l'action. */
export function push(userIds: (string | null)[], message: PushMessage) {
  const ids = [...new Set(userIds.filter((x): x is string => !!x))];
  if (ids.length) void deliver(ids, message).catch((err) => console.error("[e-team] notification :", err));
}

async function deliver(ids: string[], m: PushMessage) {
  const devices = await query<{ token: string; device_tz: string | null; user_tz: string }>(
    `SELECT d.token, d.timezone AS device_tz, u.timezone AS user_tz
       FROM push_devices d JOIN sessions s ON s.token_hash = d.session_hash JOIN users u ON u.id = d.user_id
      WHERE d.user_id IN (${ids.map(() => "?").join(",")}) AND s.expires_at > UTC_TIMESTAMP() AND u.status = 'active'`,
    ids,
  );
  const messages = devices.flatMap((d) => {
    // Un téléphone éteint reçoit plus tard : la notification expire avant l'entrée de Chabbat
    const ttl = Math.min(m.ttl ?? DAY, secondsBeforeHoly(d.device_tz ? [d.device_tz, d.user_tz] : [d.user_tz]));
    return ttl < 1 ? [] : [{ to: d.token, title: m.title, body: m.body, data: { path: m.path }, sound: "default", priority: "high", channelId: "default", ttl }];
  });
  for (let i = 0; i < messages.length; i += 100) await send(messages.slice(i, i + 100));
}

async function send(messages: { to: string }[]) {
  const headers: Record<string, string> = { "Content-Type": "application/json", Accept: "application/json" };
  if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
  const res = await fetch(process.env.EXPO_PUSH_URL ?? "https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers,
    body: JSON.stringify(messages),
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Expo : ${res.status}`);
  const { data } = (await res.json()) as { data?: { status: string; message?: string; details?: { error?: string } }[] };
  for (const [i, t] of (data ?? []).entries()) {
    if (t.status !== "error") continue;
    // Application supprimée du téléphone : on oublie l'appareil
    if (t.details?.error === "DeviceNotRegistered") await execute("DELETE FROM push_devices WHERE token = ?", [messages[i].to]);
    else console.error("[e-team] notification refusée :", t.details?.error ?? t.message);
  }
}

const REMIND_BEFORE_MIN = 15;

/** Rappel aux deux personnes, un quart d'heure avant le cours (un seul par cours). */
export async function sendLessonReminders() {
  const rows = await query<{ id: string; minutes: number; student_id: string; teacher_user: string | null; student: string; teacher: string }>(
    `SELECT l.id, GREATEST(1, ROUND(TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), l.starts_at) / 60)) AS minutes, l.student_id, t.user_id AS teacher_user,
            COALESCE(c.first_name, u.first_name) AS student, t.display_name AS teacher
       FROM lessons l JOIN teacher_profiles t ON t.id = l.teacher_profile_id JOIN users u ON u.id = l.student_id LEFT JOIN children c ON c.id = l.child_id
      WHERE l.status = 'booked' AND l.push_reminded = 0
        AND l.starts_at > UTC_TIMESTAMP() AND l.starts_at <= UTC_TIMESTAMP() + INTERVAL ${REMIND_BEFORE_MIN} MINUTE
      LIMIT 200`,
  );
  for (const l of rows.map((r) => ({ ...r, minutes: Number(r.minutes) }))) {
    const claimed = await execute("UPDATE lessons SET push_reminded = 1 WHERE id = ? AND push_reminded = 0", [l.id]);
    if (claimed.affectedRows !== 1) continue;
    const title = `Ton cours commence dans ${l.minutes} min`;
    const path = `/cours/${l.id}`;
    push([l.student_id], { title, body: `Avec ${l.teacher}`, path, ttl: l.minutes * 60 });
    push([l.teacher_user], { title, body: `Avec ${l.student}`, path, ttl: l.minutes * 60 });
  }
}
