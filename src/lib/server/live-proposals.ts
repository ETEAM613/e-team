import "server-only";
import { randomUUID } from "node:crypto";
import { zonedToUtc } from "@/lib/time";
import type { CurrentUser } from "./auth";
import type { Fail } from "./fail";
import { execute, query } from "./db";
import { getLive, LIVE_DURATIONS } from "./live";
import { adminEmails, notify, siteUrl } from "./mail";
import { pushTeam } from "./push-team";
import { getTeacherRowByUser } from "./teachers";

// Cours en direct proposés par les enseignants : mêmes règles pour le site et pour l'application mobile.

export const liveDate = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(d);

/** L'enseignant propose un cours en direct ; il est publié après validation par l'administration. */
export async function proposeLiveCourse(user: CurrentUser, p: { title: string; description: string; date: string; time: string; duration: number }): Promise<{ ok: true } | (Fail & { field?: string })> {
  const row = await getTeacherRowByUser(user.id);
  if (!row || row.status !== "approved") return { code: "not_approved", error: "Votre profil doit d'abord être validé par l'équipe." };
  const title = p.title.trim().slice(0, 160);
  const description = p.description.trim().slice(0, 2000);
  const duration = p.duration;

  if (title.length < 5) return { code: "l_title", error: "Donnez un titre à votre cours.", field: "title" };
  if (description.length < 20) return { code: "l_description", error: "Décrivez votre cours en quelques mots (20 caractères minimum).", field: "description" };
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p.date);
  if (!d) return { code: "l_date", error: "Choisissez la date du cours.", field: "date" };
  const h = /^(\d{2}):(\d{2})$/.exec(p.time);
  if (!h) return { code: "l_time", error: "Choisissez l'heure du cours.", field: "time" };
  if (!(LIVE_DURATIONS as readonly number[]).includes(duration)) return { code: "l_duration", error: "Choisissez la durée du cours.", field: "duration" };

  const start = zonedToUtc(Number(d[1]), Number(d[2]), Number(d[3]), Number(h[1]), Number(h[2]), row.timezone);
  const delay = start.getTime() - Date.now();
  if (delay < 2 * 3600000) return { code: "l_soon", error: "Proposez votre cours au moins 2 heures à l'avance, pour laisser le temps de le valider.", field: "date" };
  if (delay > 30 * 86400000) return { code: "l_far", error: "Vous pouvez proposer un cours jusqu'à 30 jours à l'avance.", field: "date" };

  await execute(
    "INSERT INTO live_courses (id, teacher_profile_id, audience, title, description, starts_at, duration_min) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [randomUUID(), row.id, row.gender, title, description, start, duration],
  );
  pushTeam("Un cours en direct est à valider", "/admin/direct", { body: `${title}, avec ${row.display_name}` });
  await notify(
    adminEmails(),
    `Nouveau cours en direct à valider : ${title}`,
    `${row.display_name} propose un cours en direct :\n\n« ${title} »\n${liveDate(start, "Europe/Paris")} (heure de Paris) · ${duration} min\n\n${description}\n\nValidez-le ici :\n${siteUrl()}/admin/direct`,
  );
  return { ok: true };
}

/** L'enseignant annule un de ses cours en direct ; les inscrits sont prévenus. */
export async function cancelOwnLive(user: CurrentUser, liveId: string) {
  const row = await getTeacherRowByUser(user.id);
  if (!row) return;
  const live = await getLive(liveId, null);
  if (!live || live.teacherProfileId !== row.id) return;
  await execute("UPDATE live_courses SET status = 'cancelled' WHERE id = ?", [liveId]);
  if (live.status === "approved") await warnRegistered(liveId, `Cours en direct annulé : ${live.title}`, `Le cours en direct « ${live.title} » avec ${live.teacherName} est annulé. Nous sommes désolés.`);
}

export async function warnRegistered(liveId: string, subject: string, text: string) {
  const people = await query<{ email: string; first_name: string }>(
    "SELECT u.email, u.first_name FROM live_registrations r JOIN users u ON u.id = r.user_id WHERE r.live_id = ?",
    [liveId],
  );
  for (const p of people) await notify(p.email, subject, `Bonjour ${p.first_name},\n\n${text}\n\nL'équipe e-team`);
}
