"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { getLive } from "@/lib/server/live";
import { cancelOwnLive, liveDate as fmt, proposeLiveCourse, warnRegistered } from "@/lib/server/live-proposals";
import { joinLive, leaveLive } from "@/lib/server/live-room";
import { notify, siteUrl } from "@/lib/server/mail";
import type { FormState } from "./auth";

const refresh = () => {
  revalidatePath("/cours-en-direct");
  revalidatePath("/femmes");
  revalidatePath("/espace-enseignant");
  revalidatePath("/admin", "layout");
};

/** L'enseignant propose un cours en direct ; il est publié après validation par l'administration. */
export async function proposeLive(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/espace-enseignant");
  const text = (k: string) => String(formData.get(k) ?? "");
  const r = await proposeLiveCourse(user, { title: text("title"), description: text("description"), date: text("date"), time: text("time"), duration: Number(formData.get("duration")) });
  if ("code" in r) return { error: r.error, field: r.field };
  refresh();
  return { ok: "Cours proposé ! Il sera publié dès que l'équipe l'aura validé." };
}

/** L'enseignant annule un de ses cours en direct ; les inscrits sont prévenus. */
export async function cancelLive(liveId: string) {
  await cancelOwnLive(await requireUser("/espace-enseignant"), liveId);
  refresh();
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
  if ("code" in (await joinLive(user, liveId))) redirect("/cours-en-direct");
  refresh();
  revalidatePath(`/direct/${liveId}`);
  redirect(`/direct/${liveId}?inscrit=1`);
}

export async function unregisterLive(liveId: string) {
  const user = await requireUser(`/direct/${liveId}`);
  await leaveLive(user, liveId);
  refresh();
  revalidatePath(`/direct/${liveId}`);
}
