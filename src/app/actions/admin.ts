"use server";

import { revalidatePath } from "next/cache";
import { sendPasswordReset } from "@/lib/server/accounts";
import { requireAdmin } from "@/lib/server/auth";
import { book, cancel } from "@/lib/server/booking";
import { execute, query } from "@/lib/server/db";
import { saveExtraFigures } from "@/lib/server/figures";
import { freeSlots } from "@/lib/server/lessons";
import { saveDays, saveWeek } from "@/lib/server/agenda";
import { writeAsTeam } from "@/lib/server/team-chat";
import { saveTeacher, teacherForm } from "@/lib/server/teacher-profile";
import { sendMail } from "@/lib/server/mail";
import { logAdmin, setPlan } from "@/lib/server/plan";
import { normalizeTz } from "@/lib/time";
import type { FormState } from "./auth";

// Tout ce que l'équipe peut faire depuis la fiche d'une personne. Chaque action vérifie le compte administrateur et s'inscrit dans l'historique.

const refresh = () => revalidatePath("/", "layout");
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

type Target = { id: string; email: string; first_name: string; last_name: string; gender: "homme" | "femme"; role: "eleve" | "parent" | "enseignant" | "admin"; timezone: string; is_test: number };
const target = async (id: string) =>
  (await query<Target>("SELECT id, email, first_name, last_name, gender, role, timezone, is_test FROM users WHERE id = ? AND deleted_at IS NULL", [id]))[0];

/** Règle les cours offerts d'un élève (ou le remet à la règle normale). */
export async function savePlan(userId: string, _: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const r = await setPlan(admin.id, userId, {
    kind: text(f, "kind"),
    count: Number(text(f, "count")),
    period: text(f, "period"),
    hours: Number(text(f, "hours").replace(",", ".")),
    maxMin: Number(text(f, "max")),
    until: text(f, "until"),
    tier: Number(text(f, "tier")),
    tell: f.get("tell") === "on",
  });
  if ("code" in r) return { error: r.error, field: r.field };
  refresh();
  return { ok: `C'est réglé : ${r.label}.` };
}

export async function saveNote(userId: string, _: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  await execute("UPDATE users SET plan_note = ? WHERE id = ?", [text(f, "note").slice(0, 500) || null, userId]);
  await logAdmin(admin.id, userId, "Note modifiée");
  refresh();
  return { ok: "Note enregistrée." };
}

/** Corrige les informations d'une personne. */
export async function saveInfos(userId: string, _: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const u = await target(userId);
  if (!u) return { error: "Cette personne n'existe plus." };
  const p = { first: text(f, "first").slice(0, 80), last: text(f, "last").slice(0, 80), email: text(f, "email").toLowerCase().slice(0, 190), phone: text(f, "phone").slice(0, 30), city: text(f, "city").slice(0, 80) };
  if (!p.first) return { error: "Indiquez le prénom.", field: "first" };
  if (!p.last) return { error: "Indiquez le nom.", field: "last" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)) return { error: "Cette adresse e-mail ne semble pas valide.", field: "email" };
  if (p.email !== u.email) {
    // L'adresse sert à se connecter ; celle d'un administrateur donne ses droits : elle ne se change pas ici
    if (u.role === "admin") return { error: "L'adresse d'un administrateur ne se change pas ici.", field: "email" };
    const [same] = await query<{ id: string }>("SELECT id FROM users WHERE email = ?", [p.email]);
    if (same) return { error: "Un autre compte utilise déjà cette adresse.", field: "email" };
  }
  const gender = u.role === "eleve" && (f.get("gender") === "homme" || f.get("gender") === "femme") ? String(f.get("gender")) : u.gender;
  if (gender !== u.gender) {
    const [next] = await query<{ id: string }>("SELECT id FROM lessons WHERE student_id = ? AND child_id IS NULL AND status = 'booked' AND starts_at > UTC_TIMESTAMP() LIMIT 1", [userId]);
    if (next) return { error: "Annulez d'abord ses cours à venir : ils sont avec un enseignant de l'autre genre.", field: "gender" };
  }
  await execute("UPDATE users SET first_name = ?, last_name = ?, email_verified_at = IF(email = ?, email_verified_at, NULL), email = ?, phone = ?, city = ?, gender = ?, timezone = ? WHERE id = ?", [
    p.first, p.last, p.email, p.email, p.phone || null, p.city || null, gender, normalizeTz(text(f, "timezone") || u.timezone), userId,
  ]);
  await logAdmin(admin.id, userId, `Informations modifiées${p.email !== u.email ? ` (e-mail : ${u.email} → ${p.email})` : ""}`);
  refresh();
  return { ok: "C'est enregistré." };
}

export async function writeToPerson(userId: string, _: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const u = await target(userId);
  const subject = text(f, "subject").slice(0, 150);
  const message = text(f, "message").slice(0, 5000);
  if (!u) return { error: "Cette personne n'existe plus." };
  if (!subject) return { error: "Indiquez le sujet.", field: "subject" };
  if (!message) return { error: "Écrivez votre message.", field: "message" };
  try {
    await sendMail(u.email, subject, `Bonjour ${u.first_name},\n\n${message}\n\nL'équipe e-team`);
  } catch (err) {
    console.error("[e-team] e-mail de l'administration :", err);
    return { error: "L'e-mail n'est pas parti. Réessayez dans un instant." };
  }
  await logAdmin(admin.id, userId, `E-mail envoyé : ${subject}`);
  refresh();
  return { ok: "E-mail envoyé." };
}

/** Message de l'équipe, dans la messagerie de la personne. */
export async function sendTeamMessage(userId: string, _: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const r = await writeAsTeam(admin, userId, text(f, "body"));
  if ("code" in r) return { error: r.error };
  await logOnce(admin.id, userId, "Message envoyé dans sa messagerie");
  refresh();
  return { ok: "sent" };
}

export async function sendResetLink(userId: string) {
  const admin = await requireAdmin();
  const u = await target(userId);
  if (!u) return;
  await sendPasswordReset(u.email);
  await logAdmin(admin.id, userId, "Lien « nouveau mot de passe » envoyé");
  refresh();
}

/* ---------- Cours ---------- */

/** Créneaux libres d'un enseignant pour cet élève. */
export async function slotsFor(userId: string, slug: string, duration: number): Promise<string[]> {
  await requireAdmin();
  const u = await target(userId);
  const [t] = await query<{ id: string; timezone: string }>("SELECT id, timezone FROM teacher_profiles WHERE slug = ? AND status = 'approved'", [slug]);
  return u && t ? freeSlots(t, duration === 60 ? 60 : 30, u.id, u.timezone) : [];
}

/** L'équipe réserve un cours pour un élève ; `offered` : offert, en plus de sa formule et jamais prélevé. */
export async function bookFor(userId: string, _: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const u = await target(userId);
  if (!u || u.role !== "eleve") return { error: "Un cours se réserve seulement pour un élève." };
  const offered = f.get("offered") === "on";
  const r = await book(
    { id: u.id, email: u.email, firstName: u.first_name, lastName: u.last_name, gender: u.gender, role: u.role, timezone: u.timezone, isTest: !!u.is_test },
    { slug: text(f, "slug"), start: text(f, "start"), duration: Number(text(f, "duration")), subject: text(f, "subject"), childId: text(f, "child"), tz: u.timezone },
    { offered },
  );
  if ("code" in r) return { error: r.error };
  await logAdmin(admin.id, userId, `Cours réservé par l'équipe${offered ? " (offert)" : ""}`);
  refresh();
  return { ok: "Cours réservé. L'élève et l'enseignant sont prévenus par e-mail." };
}

/** Offre un cours déjà réservé, ou le remet dans la règle de l'élève. */
export async function setLessonOffered(lessonId: string, offered: boolean) {
  const admin = await requireAdmin();
  // Un cours déjà prélevé ne change plus
  const r = await execute("UPDATE lessons SET offered = ? WHERE id = ? AND is_trial = 0 AND sponsor_donation_id IS NULL", [offered ? 1 : 0, lessonId]);
  const [l] = await query<{ student_id: string }>("SELECT student_id FROM lessons WHERE id = ?", [lessonId]);
  if (r.affectedRows && l) await logAdmin(admin.id, l.student_id, offered ? "Un cours offert" : "Un cours n'est plus offert");
  refresh();
}

export async function adminCancelLesson(lessonId: string) {
  const admin = await requireAdmin();
  const [l] = await query<{ student_id: string }>("SELECT student_id FROM lessons WHERE id = ?", [lessonId]);
  if (l && (await cancel(admin, lessonId)) === "ok") await logAdmin(admin.id, l.student_id, "Cours annulé par l'équipe");
  refresh();
}

/** Dit à la place de l'enseignant et de l'élève si un cours passé a eu lieu. */
export async function setLessonOutcome(lessonId: string, outcome: "done" | "student_absent" | "teacher_absent") {
  const admin = await requireAdmin();
  const label = { done: "fait", student_absent: "élève absent", teacher_absent: "enseignant absent" }[outcome];
  if (!label) return;
  const r = await execute(
    `UPDATE lessons SET teacher_outcome = ?, teacher_minutes = IF(? = 'done', duration_min, NULL)
      WHERE id = ? AND status = 'booked' AND teacher_outcome IS NULL AND student_outcome IS NULL AND sponsor_donation_id IS NULL AND starts_at + INTERVAL duration_min MINUTE < UTC_TIMESTAMP()`,
    [outcome, outcome, lessonId],
  );
  const [l] = await query<{ student_id: string }>("SELECT student_id FROM lessons WHERE id = ?", [lessonId]);
  if (r.affectedRows && l) await logAdmin(admin.id, l.student_id, `Cours passé : ${label}`);
  refresh();
}

/** Réglage rapide depuis une liste : « quota:1:week », « sponsor:2 », « free », « waiting »… */
export async function quickPlan(userId: string, value: string, tell: boolean): Promise<FormState> {
  const admin = await requireAdmin();
  const [kind, n = "", period = ""] = String(value).split(":");
  const r = await setPlan(admin.id, userId, { kind, count: Number(n), period, hours: NaN, maxMin: 0, until: "", tier: Number(n), tell: tell === true });
  if ("code" in r) return { error: r.error };
  refresh();
  return { ok: r.label };
}

/* ---------- Chiffres de l'accueil ---------- */

export async function saveFigures(_: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const n = { hours: Math.round(Number(text(f, "hours"))), waiting: Math.round(Number(text(f, "waiting"))) };
  for (const k of ["hours", "waiting"] as const) if (!(n[k] >= 0 && n[k] <= 1_000_000)) return { error: "Indiquez un nombre, à partir de 0.", field: k };
  await saveExtraFigures(n);
  await logAdmin(admin.id, null, `Chiffres de l'accueil : ${n.hours} h et ${n.waiting} élèves ajoutés`);
  refresh();
  return { ok: "C'est enregistré." };
}

/* ---------- Enseignant : l'équipe modifie sa fiche et ses horaires à sa place ---------- */

async function teacherUser(userId: string) {
  const u = await target(userId);
  return u?.role === "enseignant" ? { id: u.id, email: u.email, firstName: u.first_name, lastName: u.last_name, gender: u.gender, role: u.role, timezone: u.timezone, isTest: !!u.is_test } : null;
}
const NOT_TEACHER = { error: "Ce compte n'est pas un compte enseignant." };

/** Une seule ligne d'historique pour une suite de clics. */
async function logOnce(adminId: string, userId: string, what: string) {
  const [same] = await query<{ id: string }>("SELECT id FROM admin_log WHERE admin_id = ? AND user_id = ? AND text = ? AND created_at > CURRENT_TIMESTAMP() - INTERVAL 30 MINUTE LIMIT 1", [adminId, userId, what]);
  if (!same) await logAdmin(adminId, userId, what);
}

export async function saveTeacherFor(userId: string, _: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const u = await teacherUser(userId);
  if (!u) return NOT_TEACHER;
  const r = await saveTeacher(u, teacherForm(f), true);
  if ("code" in r) {
    if (r.kept) refresh();
    return { error: r.kept ? `${r.error} Le reste est enregistré.` : r.error, field: r.field };
  }
  await logOnce(admin.id, userId, "Profil enseignant modifié par l'équipe");
  refresh();
  return { ok: "Profil enregistré." };
}

export async function saveTeacherWeek(userId: string, _: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const u = await teacherUser(userId);
  if (!u) return NOT_TEACHER;
  const r = await saveWeek(u, f.getAll("slot").map(String));
  if ("code" in r) return { error: r.error };
  await logOnce(admin.id, userId, "Horaires modifiés par l'équipe");
  revalidatePath("/espace-enseignant");
  return { ok: `Horaires enregistrés : ${r.count} heure${r.count > 1 ? "s" : ""} par semaine.` };
}

export async function saveTeacherDays(userId: string, _: FormState, f: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const u = await teacherUser(userId);
  if (!u) return NOT_TEACHER;
  let changes: unknown = null;
  try {
    changes = JSON.parse(String(f.get("days") ?? "{}"));
  } catch {}
  const r = await saveDays(u, changes);
  if ("code" in r) return { error: r.error };
  if (r.count) await logOnce(admin.id, userId, "Horaires modifiés par l'équipe");
  revalidatePath("/espace-enseignant");
  return { ok: "Calendrier enregistré." };
}

/** Met un enseignant dans les cours SOS, ou l'en retire. */
export async function setTeacherSos(userId: string, on: boolean) {
  const admin = await requireAdmin();
  if (!(await teacherUser(userId))) return;
  await execute("UPDATE teacher_profiles SET available_now = ? WHERE user_id = ?", [on ? 1 : 0, userId]);
  await execute("UPDATE users SET sos_opt_in = ? WHERE id = ?", [on ? 1 : 0, userId]);
  await logAdmin(admin.id, userId, on ? "Ajouté aux cours SOS" : "Retiré des cours SOS");
  refresh();
}
