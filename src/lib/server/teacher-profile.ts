import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { LANGUAGES } from "@/lib/data";
import { audienceOf, subjectIds, teacherCatalogs, validTokens } from "@/lib/subjects";
import { LEVELS } from "@/lib/teacher-filters";
import { normalizeTz, TIMEZONES } from "@/lib/time";
import type { CurrentUser } from "./auth";
import type { Fail } from "./fail";
import { execute } from "./db";
import { adminEmails, notify, siteUrl } from "./mail";
import { pushTeam } from "./push-team";
import { PHOTO_MAX, PHOTO_RE } from "./my-account";
import { getTeacherRowByUser } from "./teachers";

// Fiche de l'enseignant : mêmes règles pour le site et pour l'application mobile.

/** « Rav David Cohen » pour un homme (ajouté automatiquement), le nom seul pour une femme. */
const bareName = (name: string) => name.trim().replace(/^(ha)?rav\.?\s+/i, "").replace(/\s+/g, " ");
const shownName = (name: string, gender: "homme" | "femme") => (gender === "homme" ? `Rav ${bareName(name)}` : bareName(name));

export const MIN_BIO = 150;

export type TeacherInput = { submit: boolean; /** Enregistrement automatique, pendant que la personne remplit. */ auto?: boolean; name: string; bio: string; timezone: string; photo: string; kids: boolean; subjects: string[]; languages: string[]; levels: string[]; callModes: string[]; phone: string };

/** Ce que contient le formulaire du site. */
export function teacherForm(form: FormData): TeacherInput {
  const text = (k: string) => String(form.get(k) ?? "");
  const all = (k: string) => form.getAll(k).map(String);
  return {
    submit: text("intent") === "submit",
    auto: text("intent") === "auto",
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
  };
}

/**
 * `submit` : envoi pour validation. S'il manque quelque chose, ce qui est rempli est gardé en brouillon (`kept`) et on dit ce qui manque.
 * Sinon brouillon, même incomplet. Une fiche en ligne ou en vérification ne devient jamais incomplète. Une photo vide garde la photo actuelle.
 * `byTeam` : l'équipe corrige la fiche ; la photo et la longueur du texte ne la bloquent pas.
 */
export async function saveTeacher(user: CurrentUser, p: TeacherInput, byTeam = false): Promise<{ state: "updated" | "sent" | "draft" } | (Fail & { field?: string; kept?: boolean })> {
  if (user.role !== "enseignant" && user.role !== "admin") return { code: "not_teacher", error: "Réservé aux comptes enseignants." };
  const submit = p.submit;
  const text = (v: string, max: number) => v.trim().slice(0, max);
  const pick = (list: string[], allowed: readonly string[]) => list.filter((v) => allowed.includes(v));

  const name = bareName(text(p.name, 120));
  const bio = text(p.bio, 3000);
  const tzRaw = text(p.timezone, 64);
  const tz = TIMEZONES.some((t) => t.value === tzRaw) ? tzRaw : normalizeTz(user.timezone);
  const country = (TIMEZONES.find((t) => t.value === tz)?.label ?? "").split(" (")[0];
  const rawPhoto = p.photo;
  const photo = rawPhoto && PHOTO_RE.test(rawPhoto) && rawPhoto.length < PHOTO_MAX ? rawPhoto : "";

  const teachesKids = p.kids;
  const allowedAudiences = teacherCatalogs(user.gender, teachesKids);
  const subjects = validTokens(p.subjects).filter((t) => allowedAudiences.includes(audienceOf(t.split("|")[0])));
  const languages = pick(p.languages, LANGUAGES);
  const levels = pick(p.levels, LEVELS);
  let callModes = pick(p.callModes, ["video", "whatsapp", "phone"]);
  const rawPhone = p.phone.replace(/[^\d+]/g, "").slice(0, 20);
  const phoneOk = /^\+\d{8,15}$/.test(rawPhone);

  const existing = await getTeacherRowByUser(user.id);
  const live = existing?.status === "approved" || existing?.status === "pending";
  const problem = ((): (Fail & { field: string }) | null => {
    if (name.split(" ").length < 2 || name.length < 4) return { code: "t_name", error: "Indiquez votre prénom et votre nom.", field: "name" };
    if (!byTeam && !photo && !existing?.photo && !(p.auto && live)) return { code: "t_photo", error: "Ajoutez votre photo : elle est obligatoire.", field: "photo" };
    if (!byTeam && bio.length < MIN_BIO) return { code: "t_bio", error: `Votre présentation est trop courte (${MIN_BIO} caractères minimum, environ 3 lignes).`, field: "bio" };
    if (!subjectIds(subjects).length) return { code: "t_subjects", error: "Choisissez au moins une matière.", field: "subjects" };
    if (!languages.length) return { code: "t_languages", error: "Choisissez au moins une langue.", field: "languages" };
    if (!levels.length) return { code: "t_levels", error: "Choisissez au moins un niveau.", field: "levels" };
    if (!callModes.length) return { code: "t_callModes", error: "Choisissez au moins un moyen de faire cours (vidéo, WhatsApp ou téléphone).", field: "callModes" };
    if ((callModes.includes("whatsapp") || callModes.includes("phone")) && !phoneOk)
      return { code: "t_phone", error: "Indiquez votre numéro au format international, par ex. +33612345678 ou +972501234567.", field: "phone" };
    return null;
  })();
  if (problem && live && (submit || p.auto)) return problem;
  const sending = submit && !problem;
  if (!callModes.length) callModes = ["video"];
  // Brouillon : on garde le numéro même s'il n'est pas encore au bon format
  const phone = phoneOk || (!sending && !live) ? rawPhone : "";
  const displayName = shownName(name || `${user.firstName} ${user.lastName}`, user.gender);

  // Un enseignant reçoit les adultes de son genre ; s'il enseigne aux enfants : garçons (homme) ou filles (femme).
  const accepts = teachesKids ? [user.gender, user.gender === "homme" ? "garcon" : "fille"] : [user.gender];

  // Titre, phrase d'accroche, parcours et moments de disponibilité ne sont plus demandés (vidés).
  const values = [displayName, bio, country, tz, JSON.stringify(accepts), JSON.stringify(subjects), JSON.stringify(languages), JSON.stringify(levels)];

  if (existing) {
    // Un profil déjà validé reste en ligne ; sinon il passe « en attente » s'il est envoyé.
    const status = existing.status === "approved" ? "approved" : sending || (existing.status === "pending" && !problem) ? "pending" : existing.status === "rejected" ? "rejected" : "draft";
    await execute(
      `UPDATE teacher_profiles SET display_name=?, bio=?, country=?, timezone=?, accepts=?, subjects=?, languages=?, levels=?,
         title='', headline='', available='[]', experience='[]', status=? WHERE user_id=?`,
      [...values, status, user.id],
    );
  } else {
    // L'adresse de la fiche est fixée une fois : on attend un nom entier, sinon celui du compte
    const base = (name.includes(" ") ? name : `${user.firstName} ${user.lastName}`)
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
      [randomUUID(), user.id, slug, ...values, user.gender, sending ? "pending" : "draft", gradients[Math.floor(Math.random() * gradients.length)], user.id],
    );
  }
  if (photo) await execute("UPDATE teacher_profiles SET photo = ? WHERE user_id = ?", [photo, user.id]);
  if (sending && existing?.status !== "approved" && existing?.status !== "pending") {
    pushTeam("Un profil enseignant est à vérifier", "/admin/enseignants", { body: displayName, test: user.isTest });
    await notify(
      adminEmails(),
      "Nouveau profil enseignant à vérifier",
      `${displayName} (${user.email}) a envoyé son profil enseignant.

Vérifiez-le ici :
${siteUrl()}/admin/enseignants`,
    );
  }
  await execute("UPDATE teacher_profiles SET call_modes = ?, phone = ? WHERE user_id = ?", [JSON.stringify(callModes), phone || null, user.id]);
  if (submit && problem) return { ...problem, kept: true };
  return { state: existing?.status === "approved" ? "updated" : submit ? "sent" : "draft" };
}
