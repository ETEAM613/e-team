"use server";
import { trackAction } from "@/lib/server/analytics";
import { hasInsult, INSULT_MESSAGE } from "@/lib/server/safety";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { myCurrentSos, SOS_EXPIRE_MINUTES, sosRecipients, sosTeacherProfile } from "@/lib/server/sos";
import { engagementOf } from "@/lib/server/engagement";
import { BLOCK_MESSAGE } from "@/lib/engagement";
import { notify, siteUrl } from "@/lib/server/mail";
import type { FormState } from "./auth";

// SOS = cours immédiat : l'élève demande un cours de 30 min ou 1 h MAINTENANT.
// Tous les enseignants SOS disponibles (même genre) sont prévenus ; le premier qui accepte
// crée le cours, qui démarre tout de suite sur e-team.

export async function launchSos(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/sos");
  const duration = Number(formData.get("duration")) === 60 ? 60 : 30;
  const subject = String(formData.get("subject") ?? "").trim().slice(0, 300);

  if (hasInsult(subject)) return { error: INSULT_MESSAGE };

  const eng = await engagementOf(user, duration);
  if (eng.block) return { error: BLOCK_MESSAGE[eng.block] };

  const current = await myCurrentSos(user.id);
  if (current?.status === "open") return { error: "Vous avez déjà une demande en attente." };

  const id = randomUUID();
  await execute("INSERT INTO sos_requests (id, student_id, gender, question, duration_min) VALUES (?, ?, ?, ?, ?)", [
    id,
    user.id,
    user.gender,
    subject,
    duration,
  ]);

  const teachers = await sosRecipients(user.gender, user);
  const what = `${duration === 30 ? "30 minutes" : "1 heure"}${subject ? ` · ${subject}` : ""}`;
  for (const t of teachers) {
    await notify(
      t.email,
      `⚡ Cours immédiat : ${user.firstName} veut un cours maintenant`,
      `Bonjour ${t.first_name},\n\n${user.firstName} souhaite un cours tout de suite :\n• ${what}\n\nSi vous êtes disponible maintenant, acceptez ici (le premier qui accepte donne le cours) :\n${siteUrl()}/espace-enseignant#sos\n\nLa demande expire dans ${SOS_EXPIRE_MINUTES} minutes.\nVous ne voulez plus recevoir ces demandes ? Désactivez le SOS depuis votre espace enseignant.\n\nL'équipe e-team`,
    );
  }

  await trackAction("Demande SOS", user.id);
  revalidatePath("/sos");
  return {
    ok: teachers.length
      ? `Demande envoyée à ${teachers.length} enseignant${teachers.length > 1 ? "s" : ""}. Restez sur cette page : le cours s'ouvre dès qu'un enseignant accepte.`
      : "Votre demande est enregistrée, mais aucun enseignant n'est disponible pour le moment.",
  };
}

export async function cancelSos(requestId: string) {
  const user = await requireUser("/sos");
  await execute("UPDATE sos_requests SET status = 'cancelled' WHERE id = ? AND student_id = ? AND status = 'open'", [requestId, user.id]);
  revalidatePath("/sos");
}

/** L'enseignant accepte : le premier qui clique obtient la demande, le cours est créé et démarre maintenant. */
export async function takeSos(requestId: string) {
  const user = await requireUser("/espace-enseignant");
  const profile = await sosTeacherProfile(user);
  if (!profile || profile.status !== "approved") redirect("/espace-enseignant");

  const res = await execute(
    `UPDATE sos_requests SET status = 'taken', teacher_user_id = ?, taken_at = UTC_TIMESTAMP()
      WHERE id = ? AND status = 'open' AND gender = ? AND student_id <> ?
        AND created_at > UTC_TIMESTAMP() - INTERVAL ${SOS_EXPIRE_MINUTES} MINUTE
        AND student_id IN (SELECT id FROM users WHERE is_test = ?)
        AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id = student_id AND b.blocked_id = ?) OR (b.blocker_id = ? AND b.blocked_id = student_id))`,
    [user.id, requestId, user.gender, user.id, user.isTest ? 1 : 0, user.id, user.id],
  );
  if (res.affectedRows !== 1) redirect("/espace-enseignant?sos=deja-pris#sos");

  const [req] = await query<{ student_id: string; question: string; duration_min: number }>(
    "SELECT student_id, question, duration_min FROM sos_requests WHERE id = ?",
    [requestId],
  );
  const [student] = await query<{ email: string; first_name: string; timezone: string }>("SELECT email, first_name, timezone FROM users WHERE id = ?", [req.student_id]);
  const [{ n }] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM lessons WHERE student_id = ? AND status = 'booked'", [req.student_id]);

  const lessonId = randomUUID();
  await execute(
    `INSERT INTO lessons (id, teacher_profile_id, student_id, starts_at, duration_min, subject, is_trial, student_timezone)
     VALUES (?, ?, ?, UTC_TIMESTAMP(), ?, ?, ?, ?)`,
    [lessonId, profile.id, req.student_id, req.duration_min, req.question || null, Number(n) === 0 ? 1 : 0, student?.timezone ?? "Europe/Paris"],
  );
  await execute("UPDATE sos_requests SET lesson_id = ? WHERE id = ?", [lessonId, requestId]);

  if (student) {
    await notify(
      student.email,
      `⚡ ${user.firstName} vous attend pour votre cours`,
      `Bonjour ${student.first_name},\n\n${user.firstName} ${user.lastName} a accepté votre demande. Votre cours commence maintenant :\n${siteUrl()}/cours/${lessonId}\n\nL'équipe e-team`,
    );
  }

  revalidatePath("/espace-enseignant");
  revalidatePath("/sos");
  redirect(`/cours/${lessonId}?salle=1`);
}

/** L'enseignant choisit de participer (ou non) aux cours immédiats. */
export async function setSosOptIn(on: boolean) {
  const user = await requireUser("/espace-enseignant");
  await execute("UPDATE users SET sos_opt_in = ? WHERE id = ?", [on ? 1 : 0, user.id]);
  await execute("UPDATE teacher_profiles SET available_now = ? WHERE user_id = ?", [on ? 1 : 0, user.id]);
  revalidatePath("/espace-enseignant");
  revalidatePath("/sos");
}
