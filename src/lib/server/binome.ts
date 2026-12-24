import "server-only";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { trackAction } from "./analytics";
import type { CurrentUser } from "./auth";
import { no, type Fail } from "./fail";
import { execute, query } from "./db";
import { adminEmails, notify, siteUrl } from "./mail";
import { pushTeam } from "./push-team";
import { migrate } from "./migrate";
import { blockState, hasInsult, INSULT_MESSAGE } from "./safety";
import { MOMENTS, type Gender } from "@/lib/data";
import { REPORT_REASONS } from "@/lib/site";
import { CATALOG } from "@/lib/subjects";
import { LEVELS } from "@/lib/teacher-filters";

// Binôme : trouver un partenaire d'étude. Mêmes règles pour le site et pour l'application mobile.
// - Il faut un compte ; les hommes voient seulement les hommes, les femmes seulement les femmes.
// - On montre le prénom, la ville et la demande. Jamais le nom, l'e-mail ni le téléphone.
// - On se parle dans la messagerie d'e-team, où chacun peut bloquer ou signaler.

export type BinomeCard = { id: string; firstName: string; city: string; subject: string; level: string; moments: string[]; text: string };
export type MyBinome = { subject: string; level: string; moments: string[]; text: string; status: "open" | "paused" | "removed" };

type Row = { id: string; user_id: string; subject: string; level: string; moments: string; text: string; status: MyBinome["status"]; first_name: string; city: string | null; gender: Gender };

const MIN_TEXT = 20;
export const MAX_TEXT = 500;
const NEW_CONTACTS_PER_DAY = 10;

export const binomeSubjects = (g: Gender) => CATALOG[g].subjects.map((s) => ({ value: s.id, label: s.label }));
const subjectLabel = (g: Gender, id: string) => CATALOG[g].subjects.find((s) => s.id === id)?.label ?? id;
const momentLabels = (json: string) => (JSON.parse(json) as string[]).map((m) => MOMENTS.find((x) => x.value === m)?.label ?? m);

/** Ces demandes sont-elles visibles par cette personne ? (alias SQL : r = demande, u = son auteur) */
const VISIBLE = `u.status = 'active' AND u.deleted_at IS NULL AND u.gender = ? AND u.is_test = ? AND u.id <> ?
  AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id = u.id AND b.blocked_id = ?) OR (b.blocker_id = ? AND b.blocked_id = u.id))`;
const visibleFor = (u: CurrentUser) => [u.gender, u.isTest ? 1 : 0, u.id, u.id, u.id];
const FROM = "SELECT r.id, r.user_id, r.subject, r.level, r.moments, r.text, r.status, u.first_name, u.city, u.gender FROM binome_requests r JOIN users u ON u.id = r.user_id";

/** Demandes des autres, les plus récentes d'abord. */
export async function listBinomes(user: CurrentUser): Promise<(BinomeCard & { subjectId: string })[]> {
  await migrate();
  const rows = await query<Row>(`${FROM} WHERE r.status = 'open' AND ${VISIBLE} ORDER BY r.updated_at DESC LIMIT 200`, visibleFor(user));
  return rows.map((r) => ({
    id: r.id,
    firstName: r.first_name,
    city: r.city ?? "",
    subjectId: r.subject,
    subject: subjectLabel(r.gender, r.subject),
    level: r.level,
    moments: momentLabels(r.moments),
    text: r.text,
  }));
}

export async function myBinome(userId: string): Promise<MyBinome | null> {
  await migrate();
  const [r] = await query<Row>(`${FROM} WHERE r.user_id = ?`, [userId]);
  return r ? { subject: r.subject, level: r.level, moments: JSON.parse(r.moments), text: r.text, status: r.status } : null;
}

// Numéro, e-mail ou lien : ils se donnent en privé, dans la messagerie
const CONTACT = /(?:\d[\s.\-/]?){8,}|\S+@\S+|https?:|www\.|\b[\w-]+\.(?:com|fr|net|org|me|il)\b/i;

/** Publie sa demande, ou la modifie (une seule par personne). */
export async function saveBinome(user: CurrentUser, p: { subject: string; level: string; moments: string[]; text: string }): Promise<{ ok: true } | Fail> {
  const text = p.text.trim().slice(0, MAX_TEXT);
  const moments = MOMENTS.map((m) => m.value).filter((m) => p.moments.includes(m));
  if (!CATALOG[user.gender].subjects.some((s) => s.id === p.subject)) return no("b_subject", "Choisissez une matière.", "subject");
  if (!LEVELS.includes(p.level)) return no("b_level", "Choisissez votre niveau.", "level");
  if (!moments.length) return no("b_moments", "Choisissez au moins un moment.", "moments");
  if (text.length < MIN_TEXT) return no("b_text", "Expliquez ce que vous cherchez en quelques mots (20 caractères minimum).", "text");
  if (hasInsult(text)) return no("insult", INSULT_MESSAGE, "text");
  if (CONTACT.test(text)) return no("b_contact", "N'écrivez pas de numéro, d'e-mail ni de lien ici : vous les donnerez en privé, dans la messagerie.", "text");
  const before = await myBinome(user.id);
  if (before?.status === "removed") return no("b_removed", "L'équipe a retiré votre demande. Écrivez-nous pour en savoir plus.");
  await execute(
    `INSERT INTO binome_requests (id, user_id, subject, level, moments, text) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE subject = VALUES(subject), level = VALUES(level), moments = VALUES(moments), text = VALUES(text), status = 'open', updated_at = UTC_TIMESTAMP()`,
    [randomUUID(), user.id, p.subject, p.level, JSON.stringify(moments), text],
  );
  if (!before) {
    await trackAction("Demande de binôme publiée", user.id);
    pushTeam("Nouvelle demande de binôme", "/admin/signalements", { body: `De ${user.firstName} ${user.lastName}`, test: user.isTest });
    if (!user.isTest)
      await notify(
        adminEmails(),
        `Nouvelle demande de binôme : ${user.firstName}`,
        `${user.firstName} ${user.lastName} cherche un binôme (${subjectLabel(user.gender, p.subject)}, ${p.level}).\n\n« ${text} »\n\nLa demande est en ligne. Pour la retirer :\n${siteUrl()}/admin/signalements#binomes`,
      );
  }
  revalidatePath("/binome");
  return { ok: true };
}

/** Mettre sa demande en pause (binôme trouvé) ou la remettre en ligne. */
export async function pauseBinome(userId: string, paused: boolean) {
  await execute("UPDATE binome_requests SET status = ?, updated_at = UTC_TIMESTAMP() WHERE user_id = ? AND status <> 'removed'", [paused ? "paused" : "open", userId]);
  revalidatePath("/binome");
}

/** Écrire à l'auteur d'une demande : la conversation qui existe déjà, ou la raison du refus. */
export async function openBinomeChat(user: CurrentUser, requestId: string): Promise<{ otherId: string; name: string; conversationId: string | null } | Fail> {
  await migrate();
  const gone = no("b_gone", "Cette demande n'est plus en ligne.");
  const [r] = await query<Row>(`${FROM} WHERE r.id = ? AND ${VISIBLE}`, [requestId, ...visibleFor(user)]);
  if (!r) return gone;
  const [c] = await query<{ id: string }>("SELECT id FROM conversations WHERE (student_id = ? AND peer_id = ?) OR (student_id = ? AND peer_id = ?) LIMIT 1", [user.id, r.user_id, r.user_id, user.id]);
  if (!c && r.status !== "open") return gone;
  return { otherId: r.user_id, name: r.first_name, conversationId: c?.id ?? null };
}

/** Commence la conversation avec l'auteur d'une demande (au moment du premier message). */
export async function startBinomeChat(user: CurrentUser, requestId: string): Promise<{ id: string } | Fail> {
  const r = await openBinomeChat(user, requestId);
  if ("code" in r) return r;
  if (r.conversationId) return { id: r.conversationId };
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM conversations WHERE student_id = ? AND peer_id IS NOT NULL AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY", [user.id]);
  if (Number(n) >= NEW_CONTACTS_PER_DAY) return no("b_many", "Vous avez déjà écrit à beaucoup de personnes aujourd'hui. Réessayez demain.");
  const id = randomUUID();
  await execute("INSERT INTO conversations (id, student_id, peer_id) VALUES (?, ?, ?)", [id, user.id, r.otherId]);
  return { id };
}

/** Signaler une demande : l'équipe en reçoit une copie. */
export async function reportBinome(user: CurrentUser, p: { id: string; reason: string; details: string; block: boolean }): Promise<{ ok: true } | Fail> {
  const [r] = await query<Row & { last_name: string }>(`${FROM.replace("u.first_name", "u.first_name, u.last_name")} WHERE r.id = ? AND r.user_id <> ?`, [p.id, user.id]);
  if (!r) return no("b_gone", "Cette demande n'est plus en ligne.");
  if (!REPORT_REASONS.includes(p.reason)) return no("reason", "Choisissez une raison.");
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM message_reports WHERE reporter_id = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY", [user.id]);
  if (Number(n) >= 10) return no("many_reports", "Vous avez déjà envoyé plusieurs signalements aujourd'hui. L'équipe les examine.");
  const details = p.details.trim().slice(0, 1000);
  const me = `${user.firstName} ${user.lastName}`;
  const other = `${r.first_name} ${r.last_name}`;
  await execute(
    "INSERT INTO message_reports (id, reporter_id, reported_id, reporter_name, reported_name, conversation_id, reason, details, excerpt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [randomUUID(), user.id, r.user_id, me, other, r.id, p.reason, details, `Demande de binôme : ${r.text}`],
  );
  if (p.block && !(await blockState(user.id, r.user_id))) await execute("INSERT IGNORE INTO user_blocks (blocker_id, blocked_id) VALUES (?, ?)", [user.id, r.user_id]);
  pushTeam("Une demande de binôme est signalée", "/admin/signalements");
  await notify(adminEmails(), `🚩 Signalement d'une demande de binôme : ${p.reason}`, `${me} a signalé la demande de ${other}.\n\n« ${r.text} »${details ? `\n\n${details}` : ""}\n\nDécider :\n${siteUrl()}/admin/signalements`);
  revalidatePath("/admin", "layout");
  revalidatePath("/binome");
  return { ok: true };
}

/** Toutes les demandes (administration). */
export async function adminBinomes() {
  await migrate();
  const rows = await query<Row & { last_name: string }>(`${FROM.replace("u.first_name", "u.first_name, u.last_name")} WHERE u.deleted_at IS NULL AND u.is_test = 0 ORDER BY r.updated_at DESC LIMIT 100`);
  return rows.map((r) => ({ id: r.id, name: `${r.first_name} ${r.last_name}`, subject: subjectLabel(r.gender, r.subject), level: r.level, text: r.text, status: r.status }));
}
