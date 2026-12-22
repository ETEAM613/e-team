"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { getTeacherRowByUser } from "@/lib/server/teachers";
import { getLive, LIVE_DURATIONS } from "@/lib/server/live";
import { adminEmails, notify, siteUrl } from "@/lib/server/mail";
import { zonedToUtc } from "@/lib/time";
import type { FormState } from "./auth";

const fmt = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(d);

const refresh = () => {
  revalidatePath("/cours-en-direct");
  revalidatePath("/femmes");
  revalidatePath("/espace-enseignant");
  revalidatePath("/admin");
};

/** L'enseignant propose un cours en direct ; il est publié après validation par l'administration. */
export async function proposeLive(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/espace-enseignant");
  const row = await getTeacherRowByUser(user.id);
  if (!row || row.status !== "approved") return { error: "Votre profil doit d'abord être validé par l'équipe." };

  const title = String(formData.get("title") ?? "").trim().slice(0, 160);
  const description = String(formData.get("description") ?? "").trim().slice(0, 2000);
  const date = String(formData.get("date") ?? "");
  const time = String(formData.get("time") ?? "");
  const duration = Number(formData.get("duration"));

  if (title.length < 5) return { error: "Donnez un titre à votre cours.", field: "title" };
  if (description.length < 20) return { error: "Décrivez votre cours en quelques mots (20 caractères minimum).", field: "description" };
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!d) return { error: "Choisissez la date du cours.", field: "date" };
  const h = /^(\d{2}):(\d{2})$/.exec(time);
  if (!h) return { error: "Choisissez l'heure du cours.", field: "time" };
  if (!(LIVE_DURATIONS as readonly number[]).includes(duration)) return { error: "Choisissez la durée du cours.", field: "duration" };

  const start = zonedToUtc(Number(d[1]), Number(d[2]), Number(d[3]), Number(h[1]), Number(h[2]), row.timezone);
  const delay = start.getTime() - Date.now();
  if (delay < 2 * 3600000) return { error: "Proposez votre cours au moins 2 heures à l'avance, pour laisser le temps de le valider.", field: "date" };
  if (delay > 30 * 86400000) return { error: "Vous pouvez proposer un cours jusqu'à 30 jours à l'avance.", field: "date" };

  await execute(
    "INSERT INTO live_courses (id, teacher_profile_id, audience, title, description, starts_at, duration_min) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [randomUUID(), row.id, row.gender, title, description, start, duration],
  );
  await notify(
    adminEmails(),
    `Nouveau cours en direct à valider : ${title}`,
    `${row.display_name} propose un cours en direct :\n\n« ${title} »\n${fmt(start, "Europe/Paris")} (heure de Paris) · ${duration} min\n\n${description}\n\nValidez-le ici :\n${siteUrl()}/admin#direct`,
  );
  refresh();
  return { ok: "Cours proposé ! Il sera publié dès que l'équipe l'aura validé." };
}

/** L'enseignant annule un de ses cours en direct ; les inscrits sont prévenus. */
export async function cancelLive(liveId: string) {
  const user = await requireUser("/espace-enseignant");
  const row = await getTeacherRowByUser(user.id);
  if (!row) return;
  const live = await getLive(liveId, null);
  if (!live || live.teacherProfileId !== row.id) return;
  await execute("UPDATE live_courses SET status = 'cancelled' WHERE id = ?", [liveId]);
  if (live.status === "approved") await warnRegistered(liveId, `Cours en direct annulé : ${live.title}`, `Le cours en direct « ${live.title} » avec ${live.teacherName} est annulé. Nous sommes désolés.`);
  refresh();
}

async function warnRegistered(liveId: string, subject: string, text: string) {
  const people = await query<{ email: string; first_name: string }>(
    "SELECT u.email, u.first_name FROM live_registrations r JOIN users u ON u.id = r.user_id WHERE r.live_id = ?",
    [liveId],
  );
  for (const p of people) await notify(p.email, subject, `Bonjour ${p.first_name},\n\n${text}\n\nL'équipe e-team`);
}

/** Administration : valider ou refuser une proposition. */
export async function setLiveStatus(liveId: string, status: "approved" | "rejected", formData: FormData) {
  await requireAdmin();
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;
  await execute("UPDATE live_courses SET status = ?, admin_note = ? WHERE id = ?", [status, note, liveId]);
  const live = await getLive(liveId, null);
  if (live?.teacherUserId) {
    const [t] = await query<{ email: string; first_name: string; timezone: string }>(
      "SELECT u.email, u.first_name, p.timezone FROM users u JOIN teacher_profiles p ON p.user_id = u.id WHERE u.id = ?",
      [live.teacherUserId],
    );
    if (t) {
      await notify(
        t.email,
        status === "approved" ? `Votre cours en direct est publié : ${live.title}` : `Votre cours en direct n'a pas été retenu : ${live.title}`,
        status === "approved"
          ? `Bonjour ${t.first_name},\n\nVotre cours « ${live.title} » est publié dans le programme des cours en direct.\n${fmt(live.startsAt, t.timezone)} (votre heure)\n\nLe jour J, lancez-le ici (ouverture 10 minutes avant) :\n${siteUrl()}/direct/${live.id}\n\nL'équipe e-team`
          : `Bonjour ${t.first_name},\n\nVotre proposition « ${live.title} » n'a pas été retenue.${note ? `\nMotif : ${note}` : ""}\n\nL'équipe e-team`,
      );
    }
  }
  refresh();
}

/** Administration : annuler un cours déjà publié. */
export async function adminCancelLive(liveId: string) {
  await requireAdmin();
  const live = await getLive(liveId, null);
  if (!live) return;
  await execute("UPDATE live_courses SET status = 'cancelled' WHERE id = ?", [liveId]);
  await warnRegistered(liveId, `Cours en direct annulé : ${live.title}`, `Le cours en direct « ${live.title} » avec ${live.teacherName} est annulé. Nous sommes désolés.`);
  refresh();
}

/** L'élève s'inscrit (gratuit) : il reçoit le lien par e-mail. */
export async function registerLive(liveId: string) {
  const user = await requireUser(`/direct/${liveId}`);
  const live = await getLive(liveId, user.id);
  if (!live || live.status !== "approved" || live.audience !== user.gender || user.isTest) redirect("/cours-en-direct");
  if (!live.iAmRegistered) {
    await execute("INSERT IGNORE INTO live_registrations (live_id, user_id) VALUES (?, ?)", [liveId, user.id]);
    await notify(
      user.email,
      `Inscription confirmée : ${live.title}`,
      `Bonjour ${user.firstName},\n\nVous êtes inscrit(e) au cours en direct « ${live.title} » avec ${live.teacherName}.\n${fmt(live.startsAt, user.timezone)}\n\nLe jour J, rejoignez le cours ici (ouverture 10 minutes avant) :\n${siteUrl()}/direct/${live.id}\n\nL'équipe e-team`,
    );
  }
  refresh();
  revalidatePath(`/direct/${liveId}`);
  redirect(`/direct/${liveId}?inscrit=1`);
}

export async function unregisterLive(liveId: string) {
  const user = await requireUser(`/direct/${liveId}`);
  await execute("DELETE FROM live_registrations WHERE live_id = ? AND user_id = ?", [liveId, user.id]);
  refresh();
  revalidatePath(`/direct/${liveId}`);
}
