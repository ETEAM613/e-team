import "server-only";
import { randomUUID } from "node:crypto";
import { planLabel, type Plan, type PlanKind, type PlanPeriod } from "@/lib/plan";
import { addDaysKey, dateKey, zonedParts, zonedToUtc } from "@/lib/time";
import { execute, query } from "./db";
import { notify, siteUrl } from "./mail";
import type { Fail } from "./fail";

export type PlanRow = { plan_kind: PlanKind | null; plan_count: number | null; plan_period: PlanPeriod | null; plan_max_min: number | null; plan_until: string | null; sponsored_minutes: number };
/** Colonnes à lire (la date en texte : une date de calendrier n'a pas de fuseau). */
export const PLAN_COLUMNS = "plan_kind, plan_count, plan_period, plan_max_min, DATE_FORMAT(plan_until, '%Y-%m-%d') AS plan_until, sponsored_minutes";

export const toPlan = (r: PlanRow): Plan | null =>
  r.plan_kind ? { kind: r.plan_kind, count: r.plan_count ?? 0, period: r.plan_period ?? "week", maxMin: r.plan_max_min, until: r.plan_until, minutes: r.sponsored_minutes } : null;

const midnight = (key: string, tz: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return zonedToUtc(y, m, d, 0, 0, tz);
};

/** La semaine (dimanche → samedi) ou le mois qui contient cet instant, là où habite l'élève. */
export function periodOf(at: Date, period: PlanPeriod, tz: string) {
  const p = zonedParts(at, tz);
  const from = period === "week" ? addDaysKey(dateKey(p), -p.weekday) : dateKey({ ...p, day: 1 });
  const to = period === "week" ? addDaysKey(from, 7) : p.month === 12 ? dateKey({ year: p.year + 1, month: 1, day: 1 }) : dateKey({ year: p.year, month: p.month + 1, day: 1 });
  return { from: midnight(from, tz), to: midnight(to, tz) };
}

/** Cours comptés dans la formule sur une période, depuis qu'elle est réglée (un cours offert en plus par l'équipe ne compte pas). */
export async function countIn(userId: string, { from, to }: { from: Date; to: Date }, since: Date | null) {
  const [r] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM lessons WHERE student_id = ? AND status = 'booked' AND offered = 0 AND starts_at >= ? AND starts_at < ? AND created_at >= COALESCE(?, '1970-01-01')", [userId, from, to, since]);
  return Number(r.n);
}

export const logAdmin = (adminId: string, userId: string | null, text: string) =>
  execute("INSERT INTO admin_log (id, admin_id, user_id, text) VALUES (?, ?, ?, ?)", [randomUUID(), adminId, userId, text.slice(0, 500)]);

export type PlanInput = { kind: string; count: number; period: string; hours: number; maxMin: number; until: string; tell: boolean };

/** Règle la formule d'un élève. `kind` vide : retour à la règle normale. */
export async function setPlan(adminId: string, userId: string, p: PlanInput): Promise<{ label: string } | (Fail & { field?: string })> {
  const [u] = await query<PlanRow & { role: string; email: string; first_name: string; engagement: string }>(`SELECT role, email, first_name, engagement, ${PLAN_COLUMNS} FROM users WHERE id = ? AND deleted_at IS NULL`, [userId]);
  if (!u || u.role !== "eleve") return { code: "not_student", error: "Une formule se règle seulement pour un élève." };
  const kind = (["free", "quota", "hours", "paused"] as const).find((k) => k === p.kind) ?? null;
  const count = Math.round(p.count);
  const minutes = Math.round(p.hours * 2) * 30;
  if (kind === "quota" && !(count >= 1 && count <= 50)) return { code: "count", error: "Indiquez un nombre de cours entre 1 et 50.", field: "count" };
  if (kind === "hours" && !(minutes >= 0 && minutes <= 60_000)) return { code: "hours", error: "Indiquez un nombre d'heures entre 0 et 1000.", field: "hours" };
  const until = kind && kind !== "paused" && /^\d{4}-\d{2}-\d{2}$/.test(p.until) && !isNaN(Date.parse(p.until)) ? p.until : null;
  const plan: Plan | null = kind ? { kind, count, period: p.period === "month" ? "month" : "week", maxMin: p.maxMin === 30 || p.maxMin === 60 ? p.maxMin : null, until, minutes: kind === "hours" ? minutes : 0 } : null;

  const gift = kind === "free" || kind === "quota" || kind === "hours";
  // « En pause » garde la situation de l'élève. Le retour à la règle normale lui redemande de choisir : personne ne se remet à payer sans l'avoir décidé.
  const engagement = gift ? "sponsored" : kind === null && u.engagement === "sponsored" ? "none" : u.engagement;
  // Les heures de la réserve se comptent depuis son ouverture ; les cours suivis pendant la gratuité ne seront jamais prélevés ensuite.
  const start = gift ? (u.plan_kind === kind && u.engagement === "sponsored" ? "engagement_at" : "UTC_TIMESTAMP()") : u.engagement === "sponsored" && !kind ? "NULL" : "engagement_at";
  await execute(
    `UPDATE users SET plan_kind = ?, plan_count = ?, plan_period = ?, plan_max_min = ?, plan_until = ?, sponsored_minutes = ?, engagement = ?, engagement_at = ${start} WHERE id = ?`,
    [kind, kind === "quota" ? count : null, kind === "quota" ? plan!.period : null, gift ? plan!.maxMin : null, until, kind === "hours" ? minutes : kind === "paused" ? u.sponsored_minutes : 0, engagement, userId],
  );
  const label = plan ? planLabel(plan) : "Règle normale";
  await logAdmin(adminId, userId, `Formule : ${label}`);
  if (p.tell)
    await notify(
      u.email,
      gift ? "Des cours vous sont offerts sur e-team" : kind ? "Vos réservations sont en pause" : "Votre formule a changé sur e-team",
      `Bonjour ${u.first_name},\n\n${
        gift
          ? `Bonne nouvelle : grâce à nos donateurs, vos cours vous sont offerts.\nVotre formule : ${label}.\n\nRéservez votre prochain cours ici :\n${siteUrl()}/enseignants`
          : kind
            ? `Vos réservations sont en pause pour le moment. Pour en parler avec nous :\n${siteUrl()}/contact`
            : `Pour continuer à réserver, choisissez : parrainer un élève, ou vous faire parrainer.\n${siteUrl()}/mon-engagement`
      }\n\nL'équipe e-team`,
    );
  return { label };
}
