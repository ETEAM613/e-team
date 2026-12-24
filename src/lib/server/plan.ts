import "server-only";
import { randomUUID } from "node:crypto";
import { tierOf } from "@/lib/engagement";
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

/** `kind` : formule offerte (free, quota, hours), « sponsor » (parrain, il paie), « waiting » (en attente), « paused », ou « none » (il devra choisir). */
export type PlanInput = { kind: string; count: number; period: string; hours: number; maxMin: number; until: string; tier: number; tell: boolean };

/** L'équipe met un élève dans la situation de son choix, qu'il l'ait demandé ou non. */
export async function setPlan(adminId: string, userId: string, p: PlanInput): Promise<{ label: string } | (Fail & { field?: string })> {
  const [u] = await query<PlanRow & { role: string; email: string; first_name: string; engagement: string; sponsor_tier: number | null; card_label: string | null }>(
    `SELECT role, email, first_name, engagement, sponsor_tier, card_label, ${PLAN_COLUMNS} FROM users WHERE id = ? AND deleted_at IS NULL`,
    [userId],
  );
  if (!u || u.role !== "eleve") return { code: "not_student", error: "Une formule se règle seulement pour un élève." };
  const to = (["free", "quota", "hours", "paused", "sponsor", "waiting", "none"] as const).find((k) => k === p.kind);
  if (!to) return { code: "kind", error: "Choisissez une situation." };
  const gift = to === "free" || to === "quota" || to === "hours";
  const kind: PlanKind | null = gift || to === "paused" ? to : null;
  const count = Math.round(p.count);
  const minutes = Math.round(p.hours * 2) * 30;
  const tier = tierOf(p.tier);
  if (kind === "quota" && !(count >= 1 && count <= 50)) return { code: "count", error: "Indiquez un nombre de cours entre 1 et 50.", field: "count" };
  if (kind === "hours" && !(minutes >= 0 && minutes <= 60_000)) return { code: "hours", error: "Indiquez un nombre d'heures entre 0 et 1000.", field: "hours" };
  if (to === "sponsor" && !tier) return { code: "tier", error: "Choisissez le niveau de parrainage.", field: "tier" };
  const until = gift && /^\d{4}-\d{2}-\d{2}$/.test(p.until) && !isNaN(Date.parse(p.until)) ? p.until : null;
  const plan: Plan | null = kind ? { kind, count, period: p.period === "month" ? "month" : "week", maxMin: p.maxMin === 30 || p.maxMin === 60 ? p.maxMin : null, until, minutes: kind === "hours" ? minutes : 0 } : null;

  const was = u.engagement;
  // « En pause » garde la situation de l'élève pour la suite
  const engagement = gift ? "sponsored" : to === "paused" ? was : to;
  // Les heures de la réserve se comptent depuis son ouverture ; les cours suivis avant de devenir parrain ne sont jamais prélevés.
  const same = gift ? was === "sponsored" && u.plan_kind === kind : to === "paused" || engagement === was;
  const start = to === "none" ? "NULL" : same ? "engagement_at" : "UTC_TIMESTAMP()";
  // Personne n'est débité sans l'avoir décidé : un nouveau parrain, ou un niveau plus haut, doit enregistrer sa carte lui-même
  const mustAccept = to === "sponsor" && (was !== "sponsor" || tier!.level > (u.sponsor_tier ?? 1));
  await execute(
    `UPDATE users SET plan_kind = ?, plan_count = ?, plan_period = ?, plan_max_min = ?, plan_until = ?, sponsored_minutes = ?, engagement = ?, engagement_at = ${start},
        sponsor_tier = ?, card_label = ${mustAccept ? "NULL" : "card_label"} WHERE id = ?`,
    [kind, kind === "quota" ? count : null, kind === "quota" ? plan!.period : null, gift ? plan!.maxMin : null, until, kind === "hours" ? minutes : kind === "paused" ? u.sponsored_minutes : 0, engagement, to === "sponsor" ? tier!.level : u.sponsor_tier, userId],
  );
  const label = plan ? planLabel(plan) : to === "sponsor" ? `Parrain ${tier!.name} ×${tier!.level}` : to === "waiting" ? "En attente d'un parrainage" : "Rien : il doit choisir";
  await logAdmin(adminId, userId, `Situation : ${label}`);
  const card = mustAccept || !u.card_label;
  const MAIL = {
    gift: ["Des cours vous sont offerts sur e-team", `Bonne nouvelle : grâce à nos donateurs, vos cours vous sont offerts.\nVotre formule : ${label}.\n\nRéservez votre prochain cours ici :\n${siteUrl()}/enseignants`],
    paused: ["Vos réservations sont en pause", `Vos réservations sont en pause pour le moment. Pour en parler avec nous :\n${siteUrl()}/contact`],
    sponsor: ["Votre parrainage sur e-team", `L'équipe e-team vous a inscrit(e) comme parrain, niveau ${tier?.name} : ${tier?.desc.toLowerCase().replace(/^je parraine/, "vous parrainez").replace("j'étudie", "vous étudiez")}.${card ? "\n\nRien n'est débité pour le moment. Pour accepter, enregistrez votre carte ici :" : "\n\nVous pouvez le voir ou le modifier ici :"}\n${siteUrl()}/mon-engagement`],
    waiting: ["Votre demande de parrainage", `Vous êtes sur la liste des élèves qui attendent d'être parrainés. Nous vous écrivons dès que des cours vous sont offerts.`],
    none: ["Votre situation a changé sur e-team", `Pour continuer à réserver, choisissez : parrainer un élève, ou vous faire parrainer.\n${siteUrl()}/mon-engagement`],
  }[gift ? "gift" : (to as "paused" | "sponsor" | "waiting" | "none")];
  if (p.tell) await notify(u.email, MAIL[0], `Bonjour ${u.first_name},\n\n${MAIL[1]}\n\nL'équipe e-team`);
  return { label };
}
