"use server";

import { revalidatePath } from "next/cache";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { getTeacherRowByUser } from "@/lib/server/teachers";
import { LANGUAGES } from "@/lib/data";
import { normalizeTz, TIMEZONES } from "@/lib/time";
import { audienceOf, subjectIds, teacherCatalogs, validTokens } from "@/lib/subjects";
import { adminEmails, notify, siteUrl } from "@/lib/server/mail";
import type { FormState } from "./auth";

/* ---------- Enfants d'un élève (ajoutés depuis « Mon compte ») ---------- */

const childSchema = z.object({
  firstName: z.string().trim().min(1, "Indiquez le prénom de l'enfant.").max(80),
  age: z.coerce.number().int().min(3, "Âge entre 3 et 17 ans.").max(17, "Âge entre 3 et 17 ans."),
  gender: z.enum(["garcon", "fille"], { message: "Indiquez s'il s'agit d'un garçon ou d'une fille." }),
  level: z.enum(["Débutant", "Intermédiaire", "Avancé"]).default("Débutant"),
});

export async function addChild(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = childSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const c = parsed.data;
  await execute("INSERT INTO children (id, parent_id, first_name, age, gender, level) VALUES (?, ?, ?, ?, ?, ?)", [
    randomUUID(),
    user.id,
    c.firstName,
    c.age,
    c.gender,
    c.level,
  ]);
  revalidatePath("/mon-compte");
  return { ok: `${c.firstName} a bien été ajouté(e).` };
}

export async function removeChild(childId: string) {
  const user = await requireUser();
  await execute("DELETE FROM children WHERE id = ? AND parent_id = ?", [childId, user.id]);
  revalidatePath("/mon-compte");
}

/* ---------- Enseignants : profil ---------- */

const pick = (formData: FormData, name: string, allowed: readonly string[]) =>
  formData.getAll(name).map(String).filter((v) => allowed.includes(v));

/** « Rav David Cohen » pour un homme (ajouté automatiquement), le nom seul pour une femme. */
const bareName = (name: string) => name.trim().replace(/^(ha)?rav\.?\s+/i, "").replace(/\s+/g, " ");
const shownName = (name: string, gender: "homme" | "femme") => (gender === "homme" ? `Rav ${bareName(name)}` : bareName(name));

const PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const MIN_BIO = 150;

export async function saveTeacherProfile(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/espace-enseignant");
  if (user.role !== "enseignant" && user.role !== "admin") return { error: "Réservé aux comptes enseignants." };

  // « Envoyer pour validation » : tout doit être rempli. « Brouillon » : on enregistre même incomplet.
  const submit = formData.get("intent") === "submit";
  const text = (name: string, max: number) => String(formData.get(name) ?? "").trim().slice(0, max);

  const name = bareName(text("name", 120));
  const bio = text("bio", 3000);
  const tzRaw = text("timezone", 64);
  const tz = TIMEZONES.some((t) => t.value === tzRaw) ? tzRaw : normalizeTz(user.timezone);
  const country = (TIMEZONES.find((t) => t.value === tz)?.label ?? "").split(" (")[0];
  const rawPhoto = String(formData.get("photo") ?? "");
  const photo = rawPhoto && PHOTO_RE.test(rawPhoto) && rawPhoto.length < 600_000 ? rawPhoto : "";

  const teachesKids = formData.get("kids") === "oui";
  const allowedAudiences = teacherCatalogs(user.gender, teachesKids);
  const subjects = validTokens(formData.getAll("subjects").map(String)).filter((t) => allowedAudiences.includes(audienceOf(t.split("|")[0])));
  const languages = pick(formData, "languages", LANGUAGES);
  const levels = pick(formData, "levels", ["Débutant", "Intermédiaire", "Avancé"]);
  let callModes = pick(formData, "callModes", ["video", "whatsapp", "phone"]);
  const rawPhone = String(formData.get("phone") ?? "").replace(/[^\d+]/g, "").slice(0, 20);
  const phoneOk = /^\+\d{8,15}$/.test(rawPhone);

  const existing = await getTeacherRowByUser(user.id);
  if (submit) {
    if (name.split(" ").length < 2 || name.length < 4) return { error: "Indiquez votre prénom et votre nom.", field: "name" };
    if (!photo && !existing?.photo) return { error: "Ajoutez votre photo : elle est obligatoire.", field: "photo" };
    if (bio.length < MIN_BIO) return { error: `Votre présentation est trop courte (${MIN_BIO} caractères minimum, environ 3 lignes).`, field: "bio" };
    if (!subjectIds(subjects).length) return { error: "Choisissez au moins une matière.", field: "subjects" };
    if (!languages.length) return { error: "Choisissez au moins une langue.", field: "languages" };
    if (!levels.length) return { error: "Choisissez au moins un niveau.", field: "levels" };
    if (!callModes.length) return { error: "Choisissez au moins un moyen de faire cours (vidéo, WhatsApp ou téléphone).", field: "callModes" };
    if ((callModes.includes("whatsapp") || callModes.includes("phone")) && !phoneOk)
      return { error: "Indiquez votre numéro au format international, par ex. +33612345678 ou +972501234567.", field: "phone" };
  }
  if (!callModes.length) callModes = ["video"];
  const phone = phoneOk ? rawPhone : "";
  const displayName = shownName(name || `${user.firstName} ${user.lastName}`, user.gender);

  // Un enseignant reçoit les adultes de son genre ; s'il enseigne aux enfants : garçons (homme) ou filles (femme).
  const accepts = teachesKids ? [user.gender, user.gender === "homme" ? "garcon" : "fille"] : [user.gender];

  // Titre, phrase d'accroche, parcours et moments de disponibilité ne sont plus demandés (vidés).
  const values = [displayName, bio, country, tz, JSON.stringify(accepts), JSON.stringify(subjects), JSON.stringify(languages), JSON.stringify(levels)];

  if (existing) {
    // Un profil déjà validé reste en ligne ; sinon il passe « en attente » s'il est envoyé.
    const status = existing.status === "approved" ? "approved" : submit ? "pending" : existing.status === "rejected" ? "rejected" : "draft";
    await execute(
      `UPDATE teacher_profiles SET display_name=?, bio=?, country=?, timezone=?, accepts=?, subjects=?, languages=?, levels=?,
         title='', headline='', available='[]', experience='[]', status=? WHERE user_id=?`,
      [...values, status, user.id],
    );
  } else {
    const base = name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80);
    const slug = `${base || "enseignant"}-${randomBytes(3).toString("hex")}`;
    const gradients = ["from-violet-500 to-indigo-600", "from-sky-500 to-blue-600", "from-teal-400 to-emerald-600", "from-pink-500 to-rose-500", "from-amber-400 to-orange-500", "from-fuchsia-500 to-purple-600"];
    await execute(
      `INSERT INTO teacher_profiles (id, user_id, slug, display_name, bio, country, timezone, accepts, subjects, languages, levels,
         title, headline, available, experience, gender, status, gradient, available_now)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', '[]', '[]', ?, ?, ?, (SELECT sos_opt_in FROM users WHERE id = ?))`,
      [randomUUID(), user.id, slug, ...values, user.gender, submit ? "pending" : "draft", gradients[Math.floor(Math.random() * gradients.length)], user.id],
    );
  }
  if (photo) await execute("UPDATE teacher_profiles SET photo = ? WHERE user_id = ?", [photo, user.id]);
  if (submit && existing?.status !== "approved" && existing?.status !== "pending") {
    await notify(
      adminEmails(),
      "Nouveau profil enseignant à vérifier",
      `${displayName} (${user.email}) a envoyé son profil enseignant.

Vérifiez-le ici :
${siteUrl()}/admin`,
    );
  }
  await execute("UPDATE teacher_profiles SET call_modes = ?, phone = ? WHERE user_id = ?", [JSON.stringify(callModes), phone || null, user.id]);
  revalidatePath("/espace-enseignant");
  revalidatePath("/enseignants", "layout");
  return {
    ok:
      existing?.status === "approved"
        ? "Profil mis à jour."
        : submit
          ? "Profil envoyé ! L'équipe e-team le vérifie avant sa mise en ligne."
          : "Brouillon enregistré.",
  };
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

/** Liste des enfants du parent connecté. */
export async function myChildren() {
  const user = await requireUser();
  return query<{ id: string; first_name: string; age: number; gender: "garcon" | "fille"; level: string }>(
    "SELECT id, first_name, age, gender, level FROM children WHERE parent_id = ? ORDER BY created_at",
    [user.id],
  );
}

/** Lieu de vie de l'utilisateur (horaires de Chabbat et des fêtes appliqués à ses réservations). */
export async function setMyTimezone(formData: FormData) {
  const user = await requireUser();
  const { normalizeTz } = await import("@/lib/time");
  await execute("UPDATE users SET timezone = ? WHERE id = ?", [normalizeTz(String(formData.get("timezone") ?? "")), user.id]);
  revalidatePath("/mon-compte");
}

/* ---------- Profil facultatif de l'élève (complété quand il veut, jamais obligatoire) ---------- */

export type MyProfile = { photo: string; timezone: string; city: string; phone: string; languages: string[]; saved: boolean };

export async function myProfile(): Promise<MyProfile> {
  const user = await requireUser();
  const [r] = await query<{ photo: string | null; timezone: string; city: string | null; phone: string | null; languages: string | null; profile_saved_at: Date | null }>(
    "SELECT photo, timezone, city, phone, languages, profile_saved_at FROM users WHERE id = ?",
    [user.id],
  );
  return {
    photo: r?.photo ?? "",
    timezone: r?.timezone ?? "Europe/Paris",
    city: r?.city ?? "",
    phone: r?.phone ?? "",
    languages: (r?.languages ?? "").split(",").filter(Boolean),
    saved: !!r?.profile_saved_at,
  };
}

export async function updateMyProfile(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const { STUDENT_LANGUAGES } = await import("@/lib/data");
  const city = String(formData.get("city") ?? "").trim().slice(0, 80);
  const phone = String(formData.get("phone") ?? "").trim();
  const fields = { city, phone };
  if (phone && !/^\+?[0-9 ().-]{6,25}$/.test(phone)) return { error: "Ce numéro de téléphone ne semble pas valide.", field: "phone", fields };
  const languages = formData.getAll("languages").map(String).filter((l) => (STUDENT_LANGUAGES as readonly string[]).includes(l));
  const rawPhoto = String(formData.get("photo") ?? "");
  const photo = rawPhoto && PHOTO_RE.test(rawPhoto) && rawPhoto.length < 600_000 ? rawPhoto : null;
  await execute(
    "UPDATE users SET timezone = ?, city = ?, phone = ?, languages = ?, photo = COALESCE(?, photo), profile_saved_at = UTC_TIMESTAMP() WHERE id = ?",
    [normalizeTz(String(formData.get("timezone") ?? "")), city || null, phone || null, languages.join(",") || null, photo, user.id],
  );
  revalidatePath("/mon-compte");
  return { ok: "Votre profil est enregistré. Merci !" };
}
