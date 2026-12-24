import "server-only";
import { execute, query } from "./db";
import { migrate } from "./migrate";
import { notify, siteUrl } from "./mail";
import { formatHours, type BookingBlock, type Engagement } from "@/lib/engagement";
import { PERIOD_LABEL, type Plan } from "@/lib/plan";
import { dateKey, zonedParts } from "@/lib/time";
import { countIn, periodOf, PLAN_COLUMNS, toPlan, type PlanRow } from "./plan";
import type { CurrentUser } from "./auth";

// Règles du modèle associatif, appliquées par le serveur.

export type EngagementInfo = {
  engagement: Engagement;
  tier: number | null;
  /** A déjà suivi au moins un cours (terminé, non annulé, enseignant présent). */
  firstDone: boolean;
  /** Cours réservés ou suivis (hors annulés), tous confondus. */
  lessonsCount: number;
  grantedMin: number;
  usedMin: number;
  /** Formule réglée par l'équipe, ou null (règle normale). */
  plan: Plan | null;
  /** Formule « N cours par semaine / mois » : cours déjà pris dans la période en cours. */
  usedNow: number;
  block: BookingBlock;
};

/**
 * Situation de l'élève vis-à-vis du parrainage, et ce qui l'empêche éventuellement de réserver.
 * `start` : début du cours voulu. Sans lui, on dit seulement ce qui bloque quel que soit le cours choisi.
 */
export async function engagementOf(user: Pick<CurrentUser, "id" | "role" | "timezone">, durationMin = 30, start?: Date): Promise<EngagementInfo> {
  await migrate();
  const [u] = await query<PlanRow & { engagement: Engagement; sponsor_tier: number | null; engagement_at: Date | null; card_label: string | null }>(
    `SELECT engagement, sponsor_tier, engagement_at, card_label, ${PLAN_COLUMNS} FROM users WHERE id = ?`,
    [user.id],
  );
  const [stats] = await query<{ total: number; done: number }>(
    `SELECT COUNT(*) AS total,
            SUM(starts_at + INTERVAL duration_min MINUTE < UTC_TIMESTAMP() AND COALESCE(teacher_outcome, student_outcome, '') <> 'teacher_absent') AS done
       FROM lessons WHERE student_id = ? AND status = 'booked'`,
    [user.id],
  );
  // Heures utilisées par un élève parrainé : cours réservés depuis l'attribution (hors premier cours offert)
  const [used] = await query<{ m: number | null }>(
    `SELECT SUM(duration_min) AS m FROM lessons
      WHERE student_id = ? AND status = 'booked' AND is_trial = 0 AND offered = 0 AND created_at >= COALESCE(?, '1970-01-01')`,
    [user.id, u?.engagement_at ?? null],
  );

  const engagement = u?.engagement ?? "none";
  const plan = u ? toPlan(u) : null;
  const info: EngagementInfo = {
    engagement,
    tier: u?.sponsor_tier ?? null,
    firstDone: Number(stats?.done ?? 0) > 0,
    lessonsCount: Number(stats?.total ?? 0),
    grantedMin: u?.sponsored_minutes ?? 0,
    usedMin: Number(used?.m ?? 0),
    plan,
    usedNow: 0,
    block: null,
  };

  // Les enseignants et l'équipe ne sont pas concernés
  if (user.role !== "eleve") return info;

  if (plan?.kind === "paused") {
    info.block = "paused";
  } else if (engagement === "none") {
    if (info.firstDone) info.block = "choice_required";
    else if (info.lessonsCount > 0) info.block = "first_pending";
  } else if (engagement === "waiting") {
    info.block = "waiting";
  } else if (engagement === "sponsor" && process.env.STRIPE_SECRET_KEY) {
    // Le parrain doit avoir enregistré sa carte, et son dernier prélèvement ne doit pas avoir échoué
    if (!u?.card_label) info.block = "card_required";
    else {
      const [f] = await query<{ n: number }>(
        "SELECT COUNT(*) AS n FROM lessons l JOIN donations d ON d.id = l.sponsor_donation_id WHERE l.student_id = ? AND d.status = 'failed'",
        [user.id],
      );
      if (Number(f?.n ?? 0) > 0) info.block = "payment_failed";
    }
  } else if (engagement === "sponsored") {
    if (plan?.kind === "quota") info.usedNow = await countIn(user.id, periodOf(new Date(), plan.period, user.timezone), u?.engagement_at ?? null);
    if (plan?.until && dateKey(zonedParts(start ?? new Date(), user.timezone)) > plan.until) info.block = "plan_ended";
    else if (start && plan?.maxMin && durationMin > plan.maxMin) info.block = "plan_duration";
    else if (plan?.kind === "quota") {
      if (start && (await countIn(user.id, periodOf(start, plan.period, user.timezone), u?.engagement_at ?? null)) >= plan.count) info.block = plan.period === "week" ? "plan_week" : "plan_month";
    } else if (plan?.kind !== "free" && info.grantedMin - info.usedMin < durationMin) info.block = "no_hours";
  }
  return info;
}

/** Après le premier cours : un seul e-mail pour expliquer la démarche (envoyé à la première visite qui suit). */
export async function sendChoiceEmailOnce(user: CurrentUser) {
  const res = await execute("UPDATE users SET choice_email_sent = 1 WHERE id = ? AND choice_email_sent = 0", [user.id]);
  if (res.affectedRows !== 1) return;
  await notify(
    user.email,
    "Continuez à étudier sur e-team : parrainer ou être parrainé",
    `Bonjour ${user.firstName},

Nous espérons que votre premier cours vous a plu !

Les cours sont financés par de généreux donateurs. e-team est une association : notre but est de rendre l'étude accessible à tous.

Pour continuer, choisissez votre engagement :

• Je parraine : à votre tour, vous offrez l'étude à un autre élève, à hauteur de ce que vous étudiez (ou 2, 3, 4, 5 fois plus). Vous étudiez, et vous faites étudier : vous gagnez double.

• Je me fais parrainer : si vous êtes étudiant ou n'en avez pas les moyens, nous vous trouvons un parrainage.

Choisir maintenant :
${siteUrl()}/mon-engagement

Merci de faire vivre l'étude de la Torah !
L'équipe e-team`,
  );
}

/** Minutes de cours effectués par un élève (et ses enfants) sur un mois donné. */
export async function studiedMinutes(userId: string, monthStart: Date, monthEnd: Date) {
  const [r] = await query<{ m: number | null }>(
    `SELECT SUM(COALESCE(teacher_minutes, student_minutes, duration_min)) AS m FROM lessons
      WHERE student_id = ? AND status = 'booked' AND starts_at >= ? AND starts_at < ?
        AND starts_at + INTERVAL duration_min MINUTE < UTC_TIMESTAMP()
        AND COALESCE(teacher_outcome, student_outcome, 'done') IN ('done', 'early')`,
    [userId, monthStart, monthEnd],
  );
  return Number(r?.m ?? 0);
}

export function monthBounds(d = new Date()) {
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  return { start, end };
}

/** Les trois lignes « offert / utilisé / reste » d'un élève parrainé. */
export function planFigures(info: EngagementInfo) {
  const p = info.plan;
  if (p?.kind === "free") return { granted: "Sans limite", used: `${info.lessonsCount} cours`, left: "Sans limite" };
  if (p?.kind === "quota") return { granted: `${p.count} cours ${PERIOD_LABEL[p.period]}`, used: `${info.usedNow} cours ${p.period === "week" ? "cette semaine" : "ce mois-ci"}`, left: `${Math.max(0, p.count - info.usedNow)} cours` };
  return { granted: formatHours(info.grantedMin), used: formatHours(info.usedMin), left: formatHours(Math.max(0, info.grantedMin - info.usedMin)) };
}
