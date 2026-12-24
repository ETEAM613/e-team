import "server-only";
import { planLabel } from "@/lib/plan";
import { tierOf, type Currency, type Engagement } from "@/lib/engagement";
import { query } from "./db";
import { migrate } from "./migrate";
import { PLAN_COLUMNS, toPlan, type PlanRow } from "./plan";

// Lectures de l'espace administrateur : ce qui attend l'équipe, la liste des personnes, la fiche d'une personne.

const count = async (sql: string) => Number((await query<{ n: number }>(sql))[0]?.n ?? 0);

/** Ce qui attend une réponse de l'équipe (pastilles du menu et page d'accueil). */
export async function adminTodo() {
  await migrate();
  const [waiting, teachers, lives, contacts, chats, reports, failed, confirm] = await Promise.all([
    count("SELECT COUNT(*) AS n FROM users WHERE engagement = 'waiting' AND deleted_at IS NULL"),
    count("SELECT COUNT(*) AS n FROM teacher_profiles WHERE status = 'pending'"),
    count("SELECT COUNT(*) AS n FROM live_courses WHERE status = 'pending' AND starts_at > UTC_TIMESTAMP()"),
    count("SELECT COUNT(*) AS n FROM contact_messages WHERE handled = 0"),
    count("SELECT COUNT(DISTINCT c.id) AS n FROM conversations c JOIN messages m ON m.conversation_id = c.id AND m.sender_id = c.team_for WHERE m.read_at IS NULL"),
    count("SELECT COUNT(*) AS n FROM message_reports WHERE handled = 0"),
    count("SELECT COUNT(DISTINCT l.student_id) AS n FROM lessons l JOIN donations d ON d.id = l.sponsor_donation_id WHERE d.status = 'failed'"),
    count(`SELECT COUNT(*) AS n FROM lessons WHERE status = 'booked' AND teacher_outcome IS NULL AND student_outcome IS NULL
             AND starts_at + INTERVAL duration_min MINUTE < UTC_TIMESTAMP() AND starts_at > UTC_TIMESTAMP() - INTERVAL 30 DAY`),
  ]);
  return { waiting, teachers, lives, contacts, chats, reports, failed, confirm };
}

export type Tone = "green" | "violet" | "amber" | "rose" | "grey" | "blue";
type SituationRow = PlanRow & { role: string; status: string; engagement: Engagement; sponsor_tier: number | null; card_label: string | null };

/** Qui paie, qui est gratuit : en un mot, pour la liste et la fiche. */
export function situationOf(u: SituationRow): { label: string; tone: Tone } {
  if (u.role === "admin") return { label: "Équipe", tone: "blue" };
  if (u.role === "enseignant") return { label: "Enseignant", tone: "blue" };
  const plan = toPlan(u);
  if (plan?.kind === "paused") return { label: "En pause", tone: "grey" };
  if (u.engagement === "sponsored") return { label: `Gratuit · ${plan ? planLabel(plan) : "0 h"}`, tone: "green" };
  if (u.engagement === "sponsor") return { label: `Paie · ${tierOf(u.sponsor_tier)?.name ?? ""} ×${u.sponsor_tier ?? 1}${u.card_label ? "" : " · carte manquante"}`, tone: "violet" };
  if (u.engagement === "waiting") return { label: "En attente d'un parrainage", tone: "amber" };
  return { label: "N'a pas encore choisi", tone: "grey" };
}

export const PEOPLE_FILTERS = [
  { id: "tous", label: "Tous", where: "1 = 1" },
  { id: "eleves", label: "Élèves", where: "u.role IN ('eleve', 'parent')" },
  { id: "enseignants", label: "Enseignants", where: "u.role = 'enseignant'" },
  { id: "paient", label: "Paient", where: "u.role = 'eleve' AND u.engagement = 'sponsor'" },
  { id: "gratuits", label: "Gratuits", where: "u.role = 'eleve' AND u.engagement = 'sponsored'" },
  { id: "attente", label: "En attente d'un parrainage", where: "u.engagement = 'waiting'" },
  { id: "choix", label: "N'ont pas choisi", where: "u.role = 'eleve' AND u.engagement = 'none'" },
  { id: "pause", label: "En pause", where: "u.plan_kind = 'paused'" },
  { id: "suspendus", label: "Suspendus", where: "u.status = 'suspended'" },
] as const;

export type PersonRow = SituationRow & {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  gender: "homme" | "femme";
  phone: string | null;
  city: string | null;
  is_test: number;
  created_at: Date;
  last_seen_at: Date | null;
  lessons: number;
};

export const PAGE_SIZE = 40;

export async function listPeople(filter: string, q: string, page: number) {
  await migrate();
  const words = q.trim().slice(0, 80).split(/\s+/).filter(Boolean);
  // Chaque mot doit se trouver dans le nom, l'e-mail, la ville ou le téléphone
  const like = words.map((w) => `%${w.replace(/[\\%_]/g, "\\$&")}%`);
  const search = like.map(() => " AND CONCAT_WS(' ', u.first_name, u.last_name, u.email, u.city, u.phone, t.phone, t.display_name) LIKE ?").join("");
  const from = "FROM users u LEFT JOIN teacher_profiles t ON t.user_id = u.id WHERE u.deleted_at IS NULL";
  const f = PEOPLE_FILTERS.find((x) => x.id === filter) ?? PEOPLE_FILTERS[0];
  const [rows, counts] = await Promise.all([
    query<PersonRow>(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.gender, u.role, u.status, u.engagement, u.sponsor_tier, u.card_label, COALESCE(u.phone, t.phone) AS phone, u.city, u.is_test, u.created_at, u.last_seen_at,
              ${PLAN_COLUMNS.replace("plan_kind", "u.plan_kind")},
              (SELECT COUNT(*) FROM lessons l WHERE l.status = 'booked' AND (l.student_id = u.id OR l.teacher_profile_id = t.id)) AS lessons
         ${from} AND ${f.where}${search} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`,
      [...like, PAGE_SIZE, (page - 1) * PAGE_SIZE],
    ),
    query<Record<string, number>>(`SELECT ${PEOPLE_FILTERS.map((x) => `COALESCE(SUM(${x.where}), 0) AS ${x.id}`).join(", ")} ${from}${search}`, like),
  ]);
  return { rows, counts: counts[0], filter: f.id as string, total: Number(counts[0]?.[f.id] ?? 0) };
}

export type Person = PersonRow & {
  timezone: string;
  languages: string | null;
  photo: string | null;
  currency: Currency;
  billing_cycle: "lesson" | "week" | "month";
  engagement_at: Date | null;
  plan_note: string | null;
  sponsor_request: string | null;
};

export async function getPerson(id: string) {
  await migrate();
  const [p] = await query<Person>(
    `SELECT id, first_name, last_name, email, gender, role, status, engagement, sponsor_tier, card_label, phone, city, is_test, created_at, last_seen_at, timezone, languages, photo, currency,
            billing_cycle, engagement_at, plan_note, sponsor_request, 0 AS lessons, ${PLAN_COLUMNS} FROM users WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  return p ?? null;
}

export const personLog = (id: string) =>
  query<{ id: string; text: string; created_at: Date; admin: string }>(
    "SELECT a.id, a.text, a.created_at, CONCAT(u.first_name, ' ', u.last_name) AS admin FROM admin_log a LEFT JOIN users u ON u.id = a.admin_id WHERE a.user_id = ? ORDER BY a.created_at DESC LIMIT 60",
    [id],
  );

export const SITUATION_LABEL: Record<string, string> = { etudiant: "Étudiant(e)", difficultes: "Difficultés financières", autre: "Autre" };

export function readRequest(raw: string | null): { situation: string; message: string; phone: string } | null {
  if (!raw) return null;
  try {
    const r = JSON.parse(raw) as Record<string, unknown>;
    return { situation: SITUATION_LABEL[String(r.situation)] ?? "—", message: String(r.message ?? ""), phone: String(r.phone ?? "") };
  } catch {
    return null;
  }
}
