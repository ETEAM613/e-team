import "server-only";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { trackAction } from "./analytics";
import type { CurrentUser } from "./auth";
import { execute, pool, query } from "./db";
import { engagementOf } from "./engagement";
import { freeSlots } from "./lessons";
import { notify, siteUrl } from "./mail";
import { getTeacherRowBySlug } from "./messages";
import { push } from "./push";
import { blockState } from "./safety";
import { toTeacher } from "./teachers";
import { BLOCK_MESSAGE, type BookingBlock } from "@/lib/engagement";
import { isTimezone } from "@/lib/time";
import { pushTeam } from "./push-team";

// Réserver et annuler un cours : mêmes règles pour le site et pour l'application mobile.

const fmt = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(d);

export type BookingCode = "no_start" | "closed" | "self" | "denied" | "no_child" | "child_refused" | "kids_only" | "taken" | Exclude<BookingBlock, null>;
export type BookingInput = { slug: string; start: string; duration: number; subject: string; childId: string; tz: string };
export type BookingResult = { id: string } | { code: BookingCode; error: string };

const no = (code: BookingCode, error: string): BookingResult => ({ code, error });

type Student = Pick<CurrentUser, "id" | "email" | "firstName" | "lastName" | "gender" | "role" | "timezone" | "isTest">;

/** `team` : l'équipe réserve à la place de l'élève (sa formule n'est pas vérifiée) ; `offered` : cours offert, jamais prélevé et hors formule. */
export async function book(user: Student, input: BookingInput, team?: { offered: boolean }): Promise<BookingResult> {
  const start = new Date(input.start);
  const duration = input.duration === 30 ? 30 : 60;
  const subject = input.subject.slice(0, 80) || null;
  const childId = input.childId || null;
  const studentTz = input.tz && isTimezone(input.tz) ? input.tz : "Europe/Paris";
  if (isNaN(start.getTime())) return no("no_start", "Choisissez un créneau.");

  const row = await getTeacherRowBySlug(input.slug);
  if (!row || row.status !== "approved" || !row.user_id) return no("closed", "Cet enseignant ne prend pas de réservation pour le moment.");
  if (row.user_id === user.id) return no("self", "Vous ne pouvez pas réserver un cours avec vous-même.");
  if (!!row.is_test !== user.isTest || (await blockState(user.id, row.user_id))) return no("denied", "Vous ne pouvez pas réserver avec cet enseignant.");
  const t = toTeacher(row);

  // Modèle associatif : premier cours libre, puis choix « Je parraine » / « Je me fais parrainer »
  const eng = team ? null : await engagementOf(user, duration, start);
  if (eng?.block) return no(eng.block, BLOCK_MESSAGE[eng.block]);

  // Règles d'accès : même genre pour un adulte ; pour un enfant, l'enseignant doit accepter son genre.
  let childName: string | null = null;
  if (childId) {
    const [child] = await query<{ first_name: string; gender: "garcon" | "fille" }>(
      "SELECT first_name, gender FROM children WHERE id = ? AND parent_id = ?",
      [childId, user.id],
    );
    if (!child) return no("no_child", "Enfant introuvable.");
    if (!t.accepts.includes(child.gender)) return no("child_refused", `${t.name} ne prend pas de cours pour ${child.first_name}.`);
    childName = child.first_name;
  } else if (!(t.gender === user.gender && t.accepts.includes(user.gender))) {
    return no("kids_only", "Ce cours est réservé aux enfants : choisissez pour quel enfant vous réservez.");
  }

  // Le créneau doit toujours être libre (on recalcule côté serveur, verrou contre les doubles réservations)
  const conn = await pool().getConnection();
  let lessonId = "";
  try {
    // Verrous : ce créneau de l'enseignant, et la formule de l'élève (deux réservations en même temps)
    await conn.query("SELECT GET_LOCK(?, 10), GET_LOCK(?, 10)", [`lesson-${row.id}`, `eleve-${user.id}`]);
    const again = team ? null : (await engagementOf(user, duration, start)).block;
    if (again) return no(again, BLOCK_MESSAGE[again]);
    const slots = await freeSlots({ id: row.id, timezone: row.timezone }, duration, user.id, user.timezone);
    if (!slots.includes(start.toISOString())) return no("taken", "Ce créneau vient d'être pris. Choisissez-en un autre.");
    const [{ n }] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM lessons WHERE student_id = ? AND status = 'booked'", [user.id]);
    lessonId = randomUUID();
    await execute(
      `INSERT INTO lessons (id, teacher_profile_id, student_id, child_id, starts_at, duration_min, subject, is_trial, student_timezone, offered)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [lessonId, row.id, user.id, childId, start, duration, subject, Number(n) === 0 ? 1 : 0, studentTz, team?.offered ? 1 : 0],
    );
  } finally {
    await conn.query("SELECT RELEASE_LOCK(?), RELEASE_LOCK(?)", [`lesson-${row.id}`, `eleve-${user.id}`]).catch(() => {});
    conn.release();
  }

  await trackAction("Cours réservé", user.id, `${t.name} · ${duration} min`);
  const who = childName ? `${childName} (enfant de ${user.firstName})` : `${user.firstName} ${user.lastName}`;
  const what = `${duration === 30 ? "30 min" : "1 heure"}${subject ? ` · ${subject}` : ""}`;
  await notify(
    user.email,
    `Cours réservé avec ${t.name}`,
    `Bonjour ${user.firstName},\n\n${team ? "L'équipe e-team a réservé ce cours pour vous" : "Votre cours est réservé"} :\n• ${t.name}\n• ${fmt(start, studentTz)}\n• ${what}\n\nLe jour J, rejoignez le cours depuis e-team :\n${siteUrl()}/cours/${lessonId}\n\nL'équipe e-team`,
  );
  if (!team) pushTeam("Cours réservé", "/admin/cours", { body: `${who} avec ${t.name}, ${fmt(start, "Europe/Paris")} (heure de Paris)`, test: user.isTest });
  const [teacherUser] = await query<{ email: string; first_name: string }>("SELECT email, first_name FROM users WHERE id = ?", [row.user_id]);
  if (teacherUser) {
    push([row.user_id], { title: `Nouveau cours réservé : ${childName ?? user.firstName}`, body: fmt(start, row.timezone), path: `/cours/${lessonId}` });
    await notify(
      teacherUser.email,
      `Nouveau cours réservé : ${who}`,
      `Bonjour ${teacherUser.first_name},\n\n${who} a réservé un cours avec vous :\n• ${fmt(start, row.timezone)} (votre heure)\n• ${what}\n\nDétails et accès au cours :\n${siteUrl()}/cours/${lessonId}\n\nL'équipe e-team`,
    );
  }

  revalidatePath("/mon-compte");
  revalidatePath("/espace-enseignant");
  return { id: lessonId };
}

/** Annule un cours à venir et prévient l'autre personne. */
export async function cancel(user: CurrentUser, lessonId: string): Promise<"ok" | "gone" | "denied"> {
  const [l] = await query<{
    student_id: string;
    teacher_user: string | null;
    starts_at: Date;
    status: string;
    student_timezone: string;
    timezone: string;
  }>(
    `SELECT l.student_id, t.user_id AS teacher_user, l.starts_at, l.status, l.student_timezone, t.timezone
       FROM lessons l JOIN teacher_profiles t ON t.id = l.teacher_profile_id WHERE l.id = ?`,
    [lessonId],
  );
  if (!l || l.status !== "booked") return "gone";
  const allowed = l.student_id === user.id || l.teacher_user === user.id || user.role === "admin";
  if (!allowed || new Date(l.starts_at).getTime() < Date.now()) return "denied";

  await execute("UPDATE lessons SET status = 'cancelled', cancelled_by = ? WHERE id = ?", [user.id, lessonId]);

  if (user.role !== "admin") pushTeam("Cours annulé", "/admin/cours", { body: `Par ${user.firstName} ${user.lastName}. Il était prévu le ${fmt(new Date(l.starts_at), "Europe/Paris")} (heure de Paris).`, test: user.isTest });

  // Prévenir l'autre personne (les deux, si c'est l'équipe qui annule)
  for (const otherId of [l.student_id, l.teacher_user]) {
    if (!otherId || otherId === user.id) continue;
    const [o] = await query<{ email: string; first_name: string }>("SELECT email, first_name FROM users WHERE id = ?", [otherId]);
    if (!o) continue;
    const forStudent = otherId === l.student_id;
    const when = fmt(new Date(l.starts_at), forStudent ? l.student_timezone : l.timezone);
    const team = l.student_id !== user.id && l.teacher_user !== user.id;
    push([otherId], { title: "Cours annulé", body: `Le cours du ${when} n'aura pas lieu.`, path: `/cours/${lessonId}` });
    await notify(
      o.email,
      "Cours annulé",
      `Bonjour ${o.first_name},\n\nLe cours du ${when} a été annulé par ${team ? "l'équipe e-team" : user.firstName}.${forStudent ? `\n\nVous pouvez réserver un autre créneau ici :\n${siteUrl()}/enseignants` : ""}\n\nL'équipe e-team`,
    );
  }
  revalidatePath("/mon-compte");
  revalidatePath("/espace-enseignant");
  return "ok";
}
