"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { addChildTo, removeChildFrom, saveProfile } from "@/lib/server/my-account";
import { saveTeacher } from "@/lib/server/teacher-profile";
import { notify, siteUrl } from "@/lib/server/mail";
import type { FormState } from "./auth";

/* ---------- Enfants d'un élève (ajoutés depuis « Mon compte ») ---------- */

export async function addChild(_: FormState, formData: FormData): Promise<FormState> {
  const r = await addChildTo(await requireUser(), Object.fromEntries(formData));
  if ("code" in r) return { error: r.error };
  revalidatePath("/mon-compte");
  return { ok: `${r.firstName} a bien été ajouté(e).` };
}

export async function removeChild(childId: string) {
  await removeChildFrom(await requireUser(), childId);
  revalidatePath("/mon-compte");
}

/* ---------- Enseignants : profil ---------- */

export async function saveTeacherProfile(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/espace-enseignant");
  const text = (k: string) => String(formData.get(k) ?? "");
  const all = (k: string) => formData.getAll(k).map(String);
  // « Envoyer pour validation » : tout doit être rempli. « Brouillon » : on enregistre même incomplet.
  const r = await saveTeacher(user, {
    submit: text("intent") === "submit",
    name: text("name"),
    bio: text("bio"),
    timezone: text("timezone"),
    photo: text("photo"),
    kids: text("kids") === "oui",
    subjects: all("subjects"),
    languages: all("languages"),
    levels: all("levels"),
    callModes: all("callModes"),
    phone: text("phone"),
  });
  if ("code" in r) return { error: r.error, field: r.field };
  revalidatePath("/espace-enseignant");
  revalidatePath("/enseignants", "layout");
  return { ok: { updated: "Profil mis à jour.", sent: "Profil envoyé ! L'équipe e-team le vérifie avant sa mise en ligne.", draft: "Brouillon enregistré." }[r.state] };
}

/* ---------- Administration ---------- */

export async function setTeacherStatus(profileId: string, status: "approved" | "rejected", formData?: FormData) {
  await requireAdmin();
  const note = String(formData?.get("note") ?? "").slice(0, 500) || null;
  await execute("UPDATE teacher_profiles SET status = ?, admin_note = ? WHERE id = ?", [
    status,
    note,
    profileId,
  ]);
  const [t] = await query<{ email: string | null; first_name: string | null; slug: string }>(
    "SELECT u.email, u.first_name, t.slug FROM teacher_profiles t LEFT JOIN users u ON u.id = t.user_id WHERE t.id = ?",
    [profileId],
  );
  if (t?.email) {
    await notify(
      t.email,
      status === "approved" ? "Votre profil e-team est en ligne !" : "Votre profil e-team n'a pas été validé",
      status === "approved"
        ? `Bonjour ${t.first_name},

Bonne nouvelle : votre profil enseignant est validé et visible par les élèves.
${siteUrl()}/enseignants/${t.slug}

L'équipe e-team`
        : `Bonjour ${t.first_name},

Votre profil enseignant n'a pas été validé.${note ? `
Motif : ${note}` : ""}

Vous pouvez le modifier et le renvoyer ici :
${siteUrl()}/espace-enseignant

L'équipe e-team`,
    );
  }
  revalidatePath("/admin");
  revalidatePath("/enseignants");
}

export async function setUserStatus(userId: string, status: "active" | "suspended") {
  const admin = await requireAdmin();
  if (userId === admin.id) return; // on ne peut pas se suspendre soi-même
  await execute("UPDATE users SET status = ? WHERE id = ?", [status, userId]);
  if (status === "suspended") {
    await execute("DELETE FROM sessions WHERE user_id = ?", [userId]);
  }
  revalidatePath("/admin");
}

export async function removeDemoTeachers() {
  await requireAdmin();
  await execute("DELETE FROM teacher_profiles WHERE is_demo = 1");
  revalidatePath("/admin");
  revalidatePath("/enseignants");
}

/** Lieu de vie de l'utilisateur (horaires de Chabbat et des fêtes appliqués à ses réservations). */
export async function setMyTimezone(formData: FormData) {
  const user = await requireUser();
  const { normalizeTz } = await import("@/lib/time");
  await execute("UPDATE users SET timezone = ? WHERE id = ?", [normalizeTz(String(formData.get("timezone") ?? "")), user.id]);
  revalidatePath("/mon-compte");
}

/* ---------- Profil facultatif de l'élève (complété quand il veut, jamais obligatoire) ---------- */

export async function updateMyProfile(_: FormState, formData: FormData): Promise<FormState> {
  const text = (k: string) => String(formData.get(k) ?? "");
  const p = { timezone: text("timezone"), city: text("city"), phone: text("phone"), languages: formData.getAll("languages").map(String), photo: text("photo") };
  const r = await saveProfile(await requireUser(), p);
  if ("code" in r) return { error: r.error, field: r.field, fields: { city: p.city, phone: p.phone } };
  revalidatePath("/mon-compte");
  return { ok: "Votre profil est enregistré. Merci !" };
}
