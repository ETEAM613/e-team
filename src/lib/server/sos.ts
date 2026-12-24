import "server-only";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { trackAction } from "./analytics";
import type { CurrentUser } from "./auth";
import type { Fail } from "./fail";
import { execute, query } from "./db";
import { engagementOf } from "./engagement";
import { notify, siteUrl } from "./mail";
import { migrate } from "./migrate";
import { push } from "./push";
import { hasInsult, INSULT_MESSAGE } from "./safety";
import { BLOCK_MESSAGE } from "@/lib/engagement";
import { pushTeam } from "./push-team";

// SOS = cours immédiat : la demande (30 min ou 1 h) est envoyée à TOUS les enseignants SOS libres
// (même genre que l'élève). Le premier qui accepte crée le cours, qui démarre aussitôt.
// Une demande non prise expire au bout de 20 minutes.

export const SOS_EXPIRE_MINUTES = 20;

export type SosRequest = {
  id: string;
  question: string;
  status: "open" | "taken" | "cancelled";
  createdAt: Date;
  conversationId: string | null;
  teacherName: string | null;
  studentFirstName?: string;
  durationMin: number;
  lessonId: string | null;
};

/** Dernière demande SOS de l'élève (en cours ou prise récemment). */
export async function myCurrentSos(userId: string): Promise<SosRequest | null> {
  await migrate();
  const rows = await query<{
    id: string;
    question: string;
    status: SosRequest["status"];
    created_at: Date;
    conversation_id: string | null;
    teacher_name: string | null;
    duration_min: number;
    lesson_id: string | null;
  }>(
    `SELECT s.id, s.question, s.status, s.created_at, s.conversation_id, s.duration_min, s.lesson_id, t.display_name AS teacher_name
       FROM sos_requests s LEFT JOIN teacher_profiles t ON t.user_id = s.teacher_user_id
      WHERE s.student_id = ?
        AND ((s.status = 'open' AND s.created_at > UTC_TIMESTAMP() - INTERVAL ${SOS_EXPIRE_MINUTES} MINUTE)
          OR (s.status = 'taken' AND s.taken_at > UTC_TIMESTAMP() - INTERVAL 2 HOUR))
      ORDER BY s.created_at DESC LIMIT 1`,
    [userId],
  );
  const r = rows[0];
  return r
    ? {
        id: r.id,
        question: r.question,
        status: r.status,
        createdAt: new Date(r.created_at),
        conversationId: r.conversation_id,
        teacherName: r.teacher_name,
        durationMin: r.duration_min,
        lessonId: r.lesson_id,
      }
    : null;
}

/** Enseignant SOS validé ? (renvoie son profil) */
export async function sosTeacherProfile(user: CurrentUser) {
  const rows = await query<{ id: string; available_now: number; status: string }>(
    "SELECT id, available_now, status FROM teacher_profiles WHERE user_id = ?",
    [user.id],
  );
  return rows[0] ?? null;
}

/** Demandes SOS en attente visibles par un enseignant (même genre, participant au SOS). */
export async function openSosForTeacher(user: CurrentUser): Promise<SosRequest[]> {
  await migrate();
  const profile = await sosTeacherProfile(user);
  if (!profile || profile.status !== "approved" || !profile.available_now) return [];
  const rows = await query<{ id: string; question: string; created_at: Date; first_name: string; duration_min: number }>(
    `SELECT s.id, s.question, s.created_at, s.duration_min, u.first_name
       FROM sos_requests s JOIN users u ON u.id = s.student_id
      WHERE s.status = 'open' AND s.gender = ? AND s.student_id <> ? AND u.is_test = ?
        AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id = s.student_id AND b.blocked_id = ?) OR (b.blocker_id = ? AND b.blocked_id = s.student_id))
        AND s.created_at > UTC_TIMESTAMP() - INTERVAL ${SOS_EXPIRE_MINUTES} MINUTE
      ORDER BY s.created_at`,
    [user.gender, user.id, user.isTest ? 1 : 0, user.id, user.id],
  );
  return rows.map((r) => ({
    id: r.id,
    question: r.question,
    status: "open",
    createdAt: new Date(r.created_at),
    conversationId: null,
    teacherName: null,
    studentFirstName: r.first_name,
    durationMin: r.duration_min,
    lessonId: null,
  }));
}

/** Enseignants à prévenir : participants au SOS, de ce genre, sans cours en ce moment. */
export async function sosRecipients(gender: string, student: CurrentUser) {
  return query<{ id: string; email: string; first_name: string }>(
    `SELECT u.id, u.email, u.first_name
       FROM teacher_profiles t JOIN users u ON u.id = t.user_id
      WHERE t.status = 'approved' AND t.available_now = 1 AND t.gender = ?
        AND u.status = 'active' AND u.id <> ? AND u.is_test = ?
        AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id = u.id AND b.blocked_id = ?) OR (b.blocker_id = ? AND b.blocked_id = u.id))
        AND NOT EXISTS (
          SELECT 1 FROM lessons l WHERE l.teacher_profile_id = t.id AND l.status = 'booked'
             AND l.starts_at < UTC_TIMESTAMP() + INTERVAL 60 MINUTE
             AND l.starts_at + INTERVAL l.duration_min MINUTE > UTC_TIMESTAMP()
        )`,
    [gender, student.id, student.isTest ? 1 : 0, student.id, student.id],
  );
}

const no = (code: string, error: string): Fail => ({ code, error });

/** L'élève demande un cours maintenant : tous les enseignants SOS libres sont prévenus. */
export async function askSos(user: CurrentUser, minutes: number, text: string): Promise<{ teachers: number } | Fail> {
  const duration = minutes === 60 ? 60 : 30;
  const subject = text.trim().slice(0, 300);
  if (hasInsult(subject)) return no("insult", INSULT_MESSAGE);

  const eng = await engagementOf(user, duration, new Date());
  if (eng.block) return no(eng.block, BLOCK_MESSAGE[eng.block]);

  const current = await myCurrentSos(user.id);
  if (current?.status === "open") return no("already", "Vous avez déjà une demande en attente.");

  await execute("INSERT INTO sos_requests (id, student_id, gender, question, duration_min) VALUES (?, ?, ?, ?, ?)", [randomUUID(), user.id, user.gender, subject, duration]);

  const teachers = await sosRecipients(user.gender, user);
  const what = `${duration === 30 ? "30 minutes" : "1 heure"}${subject ? ` · ${subject}` : ""}`;
  push(teachers.map((t) => t.id), { title: `SOS : ${user.firstName} veut un cours maintenant`, body: duration === 30 ? "Cours de 30 minutes" : "Cours d'une heure", path: "/sos", ttl: SOS_EXPIRE_MINUTES * 60 });
  for (const t of teachers) {
    await notify(
      t.email,
      `⚡ Cours immédiat : ${user.firstName} veut un cours maintenant`,
      `Bonjour ${t.first_name},\n\n${user.firstName} souhaite un cours tout de suite :\n• ${what}\n\nSi vous êtes disponible maintenant, acceptez ici (le premier qui accepte donne le cours) :\n${siteUrl()}/espace-enseignant#sos\n\nLa demande expire dans ${SOS_EXPIRE_MINUTES} minutes.\nVous ne voulez plus recevoir ces demandes ? Désactivez le SOS depuis votre espace enseignant.\n\nL'équipe e-team`,
    );
  }

  pushTeam("Demande SOS", "/admin/en-ce-moment", { body: `${user.firstName} ${user.lastName} veut un cours maintenant. Enseignants prévenus : ${teachers.length}.`, test: user.isTest, ttl: SOS_EXPIRE_MINUTES * 60 });
  await trackAction("Demande SOS", user.id);
  revalidatePath("/sos");
  return { teachers: teachers.length };
}

export async function dropSos(user: CurrentUser, requestId: string) {
  await execute("UPDATE sos_requests SET status = 'cancelled' WHERE id = ? AND student_id = ? AND status = 'open'", [requestId, user.id]);
  revalidatePath("/sos");
}

/** L'enseignant accepte : le premier obtient la demande, le cours est créé et démarre maintenant. */
export async function acceptSos(user: CurrentUser, requestId: string): Promise<{ lessonId: string } | Fail> {
  const profile = await sosTeacherProfile(user);
  if (!profile || profile.status !== "approved") return no("not_approved", "Votre profil n'est pas encore validé.");

  const res = await execute(
    `UPDATE sos_requests SET status = 'taken', teacher_user_id = ?, taken_at = UTC_TIMESTAMP()
      WHERE id = ? AND status = 'open' AND gender = ? AND student_id <> ?
        AND created_at > UTC_TIMESTAMP() - INTERVAL ${SOS_EXPIRE_MINUTES} MINUTE
        AND student_id IN (SELECT id FROM users WHERE is_test = ?)
        AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id = student_id AND b.blocked_id = ?) OR (b.blocker_id = ? AND b.blocked_id = student_id))`,
    [user.id, requestId, user.gender, user.id, user.isTest ? 1 : 0, user.id, user.id],
  );
  if (res.affectedRows !== 1) return no("taken", "Cette demande a déjà été prise par un autre enseignant, ou elle a expiré.");

  const [req] = await query<{ student_id: string; question: string; duration_min: number }>("SELECT student_id, question, duration_min FROM sos_requests WHERE id = ?", [requestId]);
  const [student] = await query<{ email: string; first_name: string; timezone: string }>("SELECT email, first_name, timezone FROM users WHERE id = ?", [req.student_id]);
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM lessons WHERE student_id = ? AND status = 'booked'", [req.student_id]);

  const lessonId = randomUUID();
  await execute(
    `INSERT INTO lessons (id, teacher_profile_id, student_id, starts_at, duration_min, subject, is_trial, student_timezone)
     VALUES (?, ?, ?, UTC_TIMESTAMP(), ?, ?, ?, ?)`,
    [lessonId, profile.id, req.student_id, req.duration_min, req.question || null, Number(n) === 0 ? 1 : 0, student?.timezone ?? "Europe/Paris"],
  );
  await execute("UPDATE sos_requests SET lesson_id = ? WHERE id = ?", [lessonId, requestId]);

  pushTeam("SOS accepté", "/admin/en-ce-moment", { body: `${user.firstName} ${user.lastName} commence un cours avec ${student?.first_name ?? "un élève"}.`, test: user.isTest, ttl: req.duration_min * 60 });
  if (student) {
    push([req.student_id], { title: `${user.firstName} t'attend pour ton cours`, body: "Ton cours commence maintenant.", path: `/cours/${lessonId}`, ttl: req.duration_min * 60 });
    await notify(
      student.email,
      `⚡ ${user.firstName} vous attend pour votre cours`,
      `Bonjour ${student.first_name},\n\n${user.firstName} ${user.lastName} a accepté votre demande. Votre cours commence maintenant :\n${siteUrl()}/cours/${lessonId}\n\nL'équipe e-team`,
    );
  }
  revalidatePath("/espace-enseignant");
  revalidatePath("/sos");
  return { lessonId };
}

/** L'enseignant choisit de participer (ou non) aux cours immédiats. */
export async function joinSos(user: CurrentUser, on: boolean) {
  await execute("UPDATE users SET sos_opt_in = ? WHERE id = ?", [on ? 1 : 0, user.id]);
  await execute("UPDATE teacher_profiles SET available_now = ? WHERE user_id = ?", [on ? 1 : 0, user.id]);
  revalidatePath("/sos");
}
