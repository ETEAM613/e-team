import "server-only";
import { query } from "./db";

// Sécurité de la messagerie : blocages entre deux personnes et filtre d'insultes.

/** Qui a bloqué qui ? « me » = j'ai bloqué l'autre, « them » = l'autre m'a bloqué. */
export async function blockState(me: string, other: string | null): Promise<"me" | "them" | null> {
  if (!other) return null;
  const rows = await query<{ blocker_id: string }>(
    "SELECT blocker_id FROM user_blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)",
    [me, other, other, me],
  );
  if (rows.some((r) => r.blocker_id === me)) return "me";
  return rows.length ? "them" : null;
}

// Insultes sans ambiguïté seulement : les mots qui existent dans les textes étudiés ne sont pas bloqués.
const INSULTS = [
  "connard", "connards", "connasse", "connasses", "salope", "salopes", "pute", "putes", "encule", "encules", "enculer", "fdp", "ntm",
  "nique ta mere", "nique ta race", "fils de pute", "ta gueule", "sale juif", "sale juive", "sale arabe", "sale noir", "youpin", "youpine",
  "bougnoule", "negro", "pedophile de merde", "fuck", "fucking", "motherfucker", "bitch", "cunt", "nigger", "kike", "faggot",
  "בן זונה", "שרמוטה", "כוס אמק",
];

const plain = (s: string) =>
  ` ${s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")} `;

export function hasInsult(text: string) {
  const t = plain(text);
  return INSULTS.some((w) => t.includes(plain(w)));
}

export const INSULT_MESSAGE = "Ce message contient des mots qui ne sont pas acceptés sur e-team. Merci de le reformuler.";
