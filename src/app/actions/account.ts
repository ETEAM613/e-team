"use server";

import { revalidatePath } from "next/cache";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { getTeacherRowByUser } from "@/lib/server/teachers";
import { LANGUAGES, MOMENTS } from "@/lib/data";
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

const teacherSchema = z.object({
  displayName: z.string().trim().min(2, "Indiquez le nom affiché.").max(120),
  title: z.string().trim().min(2, "Indiquez votre titre (ex. : Rav · Roch Collel).").max(160),
  headline: z.string().trim().min(10, "Ajoutez une phrase d'accroche (10 caractères minimum).").max(200),
  bio: z.string().trim().min(80, "Présentez-vous en quelques lignes (80 caractères minimum).").max(3000),
  country: z.string().trim().min(2, "Indiquez votre pays.").max(80),
  experience: z.string().max(2000).default(""),
});

export async function saveTeacherProfile(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/espace-enseignant");
  if (user.role !== "enseignant" && user.role !== "admin") return { error: "Réservé aux comptes enseignants." };

  // « Envoyer pour validation » : tout doit être rempli. « Brouillon » : on enregistre même incomplet.
  const submit = formData.get("intent") === "submit";
  const text = (name: string, max: number) => String(formData.get(name) ?? "").trim().slice(0, max);
  let d: z.infer<typeof teacherSchema>;
  if (submit) {
    const parsed = teacherSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { error: parsed.error.issues[0]?.message, field: String(parsed.error.issues[0]?.path[0] ?? "") };
    d = parsed.data;
  } else {
    d = {
      displayName: text("displayName", 120) || `${user.firstName} ${user.lastName}`,
      title: text("title", 160),
      headline: text("headline", 200),
      bio: text("bio", 3000),
      country: text("country", 80),
      experience: text("experience", 2000),
    };
  }

  const teachesKids = formData.get("kids") === "oui";
  const allowedAudiences = teacherCatalogs(user.gender, teachesKids);
  const subjects = validTokens(formData.getAll("subjects").map(String)).filter((t) => allowedAudiences.includes(audienceOf(t.split("|")[0])));
  const languages = pick(formData, "languages", LANGUAGES);
  const levels = pick(formData, "levels", ["Débutant", "Intermédiaire", "Avancé"]);
  const available = pick(formData, "available", MOMENTS.map((m) => m.value));
  let callModes = pick(formData, "callModes", ["video", "whatsapp", "phone"]);
  const rawPhone = String(formData.get("phone") ?? "").replace(/[^\d+]/g, "").slice(0, 20);
  const phoneOk = /^\+\d{8,15}$/.test(rawPhone);
  if (submit) {
    if (!subjectIds(subjects).length) return { error: "Choisissez au moins une matière.", field: "subjects" };
    if (!languages.length) return { error: "Choisissez au moins une langue.", field: "languages" };
    if (!levels.length) return { error: "Choisissez au moins un niveau.", field: "levels" };
    if (!available.length) return { error: "Choisissez au moins un moment de disponibilité.", field: "available" };
    if (!callModes.length) return { error: "Choisissez au moins un moyen de faire cours (vidéo, WhatsApp ou téléphone).", field: "callModes" };
    if ((callModes.includes("whatsapp") || callModes.includes("phone")) && !phoneOk)
      return { error: "Indiquez votre numéro au format international, par ex. +33612345678 ou +972501234567.", field: "phone" };
  }
  if (!callModes.length) callModes = ["video"];
  const phone = phoneOk ? rawPhone : "";

  // Un enseignant reçoit les adultes de son genre ; s'il enseigne aux enfants : garçons (homme) ou filles (femme).
  const accepts = teachesKids ? [user.gender, user.gender === "homme" ? "garcon" : "fille"] : [user.gender];
  const experience = d.experience.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 10);

  const existing = await getTeacherRowByUser(user.id);
  const values = [
    d.displayName, d.title, d.headline, d.bio, d.country,
    JSON.stringify(accepts), JSON.stringify(subjects), JSON.stringify(languages),
    JSON.stringify(levels), JSON.stringify(available), JSON.stringify(experience),
  ];

  if (existing) {
    // Un profil déjà validé reste en ligne ; sinon il passe « en attente » s'il est envoyé.
    const status = existing.status === "approved" ? "approved" : submit ? "pending" : existing.status === "rejected" ? "rejected" : "draft";
    await execute(
      `UPDATE teacher_profiles SET display_name=?, title=?, headline=?, bio=?, country=?, accepts=?, subjects=?, languages=?,
         levels=?, available=?, experience=?, status=? WHERE user_id=?`,
      [...values, status, user.id],
    );
  } else {
    const base = d.displayName
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80);
    const slug = `${base || "enseignant"}-${randomBytes(3).toString("hex")}`;
    const gradients = ["from-violet-500 to-indigo-600", "from-sky-500 to-blue-600", "from-teal-400 to-emerald-600", "from-pink-500 to-rose-500", "from-amber-400 to-orange-500", "from-fuchsia-500 to-purple-600"];
    await execute(
      `INSERT INTO teacher_profiles (id, user_id, slug, display_name, title, headline, bio, country, accepts, subjects, languages,
         levels, available, experience, gender, status, gradient, available_now)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, (SELECT sos_opt_in FROM users WHERE id = ?))`,
      [randomUUID(), user.id, slug, ...values, user.gender, submit ? "pending" : "draft", gradients[Math.floor(Math.random() * gradients.length)], user.id],
    );
  }
  if (submit && existing?.status !== "approved" && existing?.status !== "pending") {
    await notify(
      adminEmails(),
      "Nouveau profil enseignant à vérifier",
      `${d.displayName} (${user.email}) a envoyé son profil enseignant.

Vérifiez-le ici :
${siteUrl()}/admin`,
    );
  }
  await execute("UPDATE teacher_profiles SET call_modes = ?, phone = ? WHERE user_id = ?", [JSON.stringify(callModes), phone || null, user.id]);
  revalidatePath("/espace-enseignant");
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
