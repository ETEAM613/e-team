import "server-only";
import { query } from "./db";
import { migrate } from "./migrate";
import { dateKey, zonedParts, zonedToUtc } from "@/lib/time";
import { holyWindows } from "./shabbat";

// Réservation de cours : calcul des créneaux libres et listes de cours.

export const BOOKING_DAYS = 35; // on peut réserver jusqu'à 5 semaines à l'avance
export const MIN_NOTICE_MIN = 60; // au plus tard 1 heure avant le début
const STEP = 30 * 60 * 1000;

export async function getAvailability(profileId: string): Promise<Set<string>> {
  await migrate();
  const rows = await query<{ weekday: number; hour: number }>(
    "SELECT weekday, hour FROM teacher_availability WHERE teacher_profile_id = ?",
    [profileId],
  );
  return new Set(rows.map((r) => `${r.weekday}-${r.hour}`));
}

/** Jours modifiés à la main (date → heures disponibles ; liste vide = journée bloquée). */
export async function getDayOverrides(profileId: string): Promise<Map<string, Set<number>>> {
  await migrate();
  const rows = await query<{ day: string; hours: string }>(
    "SELECT DATE_FORMAT(day, '%Y-%m-%d') AS day, hours FROM availability_days WHERE teacher_profile_id = ? AND day >= UTC_DATE() - INTERVAL 1 DAY",
    [profileId],
  );
  const map = new Map<string, Set<number>>();
  for (const r of rows) {
    let hours: number[] = [];
    try {
      hours = JSON.parse(r.hours);
    } catch {}
    map.set(r.day, new Set(hours));
  }
  return map;
}

type Busy = { start: number; end: number };

async function busyTimes(profileId: string, studentId: string | null, from: Date, to: Date): Promise<Busy[]> {
  const rows = await query<{ starts_at: Date; duration_min: number }>(
    `SELECT starts_at, duration_min FROM lessons
      WHERE status = 'booked' AND starts_at < ? AND starts_at > ? - INTERVAL 2 HOUR
        AND (teacher_profile_id = ? OR student_id = ?)`,
    [to, from, profileId, studentId ?? ""],
  );
  return rows.map((r) => {
    const start = new Date(r.starts_at).getTime();
    return { start, end: start + r.duration_min * 60000 };
  });
}

/**
 * Créneaux libres (début en UTC) pour une durée donnée : dans les disponibilités hebdomadaires
 * de l'enseignant (son fuseau), sans chevaucher un cours déjà réservé (de l'enseignant ou de l'élève).
 */
export async function freeSlots(
  profile: { id: string; timezone: string },
  durationMin: 30 | 60,
  studentId: string | null,
  studentTz = "Europe/Paris",
  now = new Date(),
): Promise<string[]> {
  const [avail, overrides] = await Promise.all([getAvailability(profile.id), getDayOverrides(profile.id)]);
  if (avail.size === 0 && overrides.size === 0) return [];
  const tz = profile.timezone;
  // Une date modifiée remplace la semaine type pour ce jour-là
  const isOpen = (key: string, weekday: number, hour: number) =>
    overrides.has(key) ? overrides.get(key)!.has(hour) : avail.has(`${weekday}-${hour}`);
  const earliest = now.getTime() + MIN_NOTICE_MIN * 60000;
  const horizon = now.getTime() + BOOKING_DAYS * 24 * 3600 * 1000;
  const busy = await busyTimes(profile.id, studentId, now, new Date(horizon));
  // Chabbat et fêtes : bloqués selon le pays de l'enseignant ET celui de l'élève
  for (const tzone of new Set([tz, studentTz])) for (const w of holyWindows(tzone, now, new Date(horizon))) busy.push({ start: w.start, end: w.end });
  const covered = (t: number) => {
    const p = zonedParts(new Date(t), tz);
    return isOpen(dateKey(p), p.weekday, p.hour);
  };

  const slots = new Set<string>();
  for (let d = 0; d <= BOOKING_DAYS; d++) {
    const day = zonedParts(new Date(now.getTime() + d * 24 * 3600 * 1000), tz);
    for (let h = 0; h < 24; h++) {
      if (!isOpen(dateKey(day), day.weekday, h)) continue;
      for (const m of [0, 30]) {
        const start = zonedToUtc(day.year, day.month, day.day, h, m, tz).getTime();
        if (start < earliest || start > horizon) continue;
        const end = start + durationMin * 60000;
        let ok = true;
        for (let t = start; t < end; t += STEP) if (!covered(t)) ok = false;
        if (ok && busy.some((b) => start < b.end && end > b.start)) ok = false;
        if (ok) slots.add(new Date(start).toISOString());
      }
    }
  }
  return [...slots].sort();
}

export type LessonItem = {
  id: string;
  startsAt: Date;
  durationMin: number;
  subject: string | null;
  status: "booked" | "cancelled";
  isTrial: boolean;
  /** Offert par l'équipe, hors formule. */
  offered: boolean;
  /** Déjà compté dans un prélèvement de parrainage. */
  charged: boolean;
  studentId: string;
  teacherName: string;
  teacherSlug: string;
  teacherGradient: string;
  studentName: string;
  childId: string | null;
  childName: string | null;
  mode: "video" | "whatsapp" | "phone" | null;
  startedAt: Date | null;
  videoMinutes: number | null;
  teacherOutcome: Outcome | null;
  teacherMinutes: number | null;
  studentOutcome: Outcome | null;
  studentMinutes: number | null;
};

export type Outcome = "done" | "early" | "student_absent" | "teacher_absent";

/** Statut lisible d'un cours, pour les tableaux de bord et la comptabilité. */
export function lessonState(l: LessonItem, now: number) {
  const end = l.startsAt.getTime() + l.durationMin * 60000;
  const outcome = l.teacherOutcome ?? l.studentOutcome;
  const minutes = l.mode === "video" && l.videoMinutes != null ? l.videoMinutes : (l.teacherMinutes ?? l.studentMinutes);
  if (l.status === "cancelled") return { key: "cancelled", label: "Annulé", tone: "bg-slate-100 text-slate-600", minutes: 0 };
  if (outcome === "done") return { key: "done", label: `Effectué${minutes ? ` · ${minutes} min` : ""}`, tone: "bg-emerald-50 text-emerald-700", minutes: minutes ?? l.durationMin };
  if (outcome === "early") return { key: "early", label: `Terminé en avance${minutes ? ` · ${minutes} min` : ""}`, tone: "bg-amber-50 text-amber-700", minutes: minutes ?? 0 };
  if (outcome === "student_absent") return { key: "student_absent", label: "Élève absent", tone: "bg-rose-50 text-rose-700", minutes: 0 };
  if (outcome === "teacher_absent") return { key: "teacher_absent", label: "Enseignant absent", tone: "bg-rose-50 text-rose-700", minutes: 0 };
  if (now > end) return { key: "to_confirm", label: "À confirmer", tone: "bg-amber-50 text-amber-700", minutes: 0 };
  if (l.startedAt) return { key: "live", label: "En cours", tone: "bg-brand-50 text-brand-700", minutes: 0 };
  return { key: "scheduled", label: "Programmé", tone: "bg-surface text-ink", minutes: 0 };
}

const LESSON_SELECT = `SELECT l.id, l.starts_at, l.duration_min, l.subject, l.status, l.is_trial, l.offered, l.student_id, l.sponsor_donation_id,
       t.display_name AS teacher_name, t.slug AS teacher_slug, t.gradient AS teacher_gradient,
       CONCAT(u.first_name, ' ', u.last_name) AS student_name, l.child_id, c.first_name AS child_name,
       l.mode, l.started_at, l.video_minutes, l.teacher_outcome, l.teacher_minutes, l.student_outcome, l.student_minutes
  FROM lessons l
  JOIN teacher_profiles t ON t.id = l.teacher_profile_id
  JOIN users u ON u.id = l.student_id
  LEFT JOIN children c ON c.id = l.child_id`;

type LessonRow = {
  id: string;
  starts_at: Date;
  duration_min: number;
  subject: string | null;
  status: "booked" | "cancelled";
  is_trial: number;
  offered: number;
  student_id: string;
  sponsor_donation_id: string | null;
  teacher_name: string;
  teacher_slug: string;
  teacher_gradient: string;
  student_name: string;
  child_id: string | null;
  child_name: string | null;
  mode: LessonItem["mode"];
  started_at: Date | null;
  video_minutes: number | null;
  teacher_outcome: Outcome | null;
  teacher_minutes: number | null;
  student_outcome: Outcome | null;
  student_minutes: number | null;
};

const toItem = (r: LessonRow): LessonItem => ({
  id: r.id,
  startsAt: new Date(r.starts_at),
  durationMin: r.duration_min,
  subject: r.subject,
  status: r.status,
  isTrial: !!r.is_trial,
  offered: !!r.offered,
  charged: !!r.sponsor_donation_id,
  studentId: r.student_id,
  teacherName: r.teacher_name,
  teacherSlug: r.teacher_slug,
  teacherGradient: r.teacher_gradient,
  studentName: r.student_name,
  childId: r.child_id,
  childName: r.child_name,
  mode: r.mode,
  startedAt: r.started_at ? new Date(r.started_at) : null,
  videoMinutes: r.video_minutes,
  teacherOutcome: r.teacher_outcome,
  teacherMinutes: r.teacher_minutes,
  studentOutcome: r.student_outcome,
  studentMinutes: r.student_minutes,
});

/** Cours à venir (et en cours) d'un élève. */
export async function studentLessons(userId: string) {
  await migrate();
  const rows = await query<LessonRow>(
    `${LESSON_SELECT} WHERE l.student_id = ? AND l.starts_at > UTC_TIMESTAMP() - INTERVAL 30 DAY ORDER BY l.starts_at`,
    [userId],
  );
  return rows.map(toItem);
}

/** Cours à venir d'un enseignant (via son profil). */
export async function teacherLessons(userId: string) {
  await migrate();
  const rows = await query<LessonRow>(
    `${LESSON_SELECT} WHERE t.user_id = ? AND l.starts_at > UTC_TIMESTAMP() - INTERVAL 30 DAY ORDER BY l.starts_at`,
    [userId],
  );
  return rows.map(toItem);
}

/** Cours choisis par l'administration (`where` est écrit dans le code, jamais par un visiteur). */
export async function lessonsWhere(where: string, params: unknown[], order = "l.starts_at DESC", limit = 200) {
  await migrate();
  return (await query<LessonRow>(`${LESSON_SELECT} WHERE ${where} ORDER BY ${order} LIMIT ${limit}`, params)).map(toItem);
}

/** Un cours, seulement pour l'élève, l'enseignant ou un admin. */
export async function lessonForUser(lessonId: string, user: { id: string; role: string }) {
  await migrate();
  const rows = await query<LessonRow & { teacher_user: string | null; daily_room: string | null; teacher_phone: string | null; call_modes: string }>(
    `${LESSON_SELECT.replace("SELECT l.id,", "SELECT l.id, t.user_id AS teacher_user, l.daily_room, t.phone AS teacher_phone, t.call_modes,")} WHERE l.id = ?`,
    [lessonId],
  );
  const r = rows[0];
  if (!r || (r.student_id !== user.id && r.teacher_user !== user.id && user.role !== "admin")) return null;
  let callModes: ("video" | "whatsapp" | "phone")[] = ["video"];
  try {
    callModes = JSON.parse(r.call_modes);
  } catch {}
  return { ...toItem(r), iAmTeacher: r.teacher_user === user.id, iAmStudent: r.student_id === user.id, dailyRoom: r.daily_room, teacherPhone: r.teacher_phone, callModes };
}
