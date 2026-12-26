import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { hashPassword, isAdminEmail, sha256, verifyPassword, type Role } from "./auth";
import { trackAction } from "./analytics";
import { execute, query } from "./db";
import { migrate } from "./migrate";
import { notify, siteUrl, TEST_DOMAIN } from "./mail";
import { ensureDemoLesson } from "./test-accounts";
import { normalizeTz } from "@/lib/time";
import { pushTeam } from "./push-team";
import { forget, SLOW_DOWN, TOO_MANY, tooMany, tooManyFromHere } from "./limits";

// Inscription, connexion et mot de passe oublié : règles communes au site et à l'application mobile.
// L'ouverture de la session (cookie ou jeton) est faite par l'appelant.

export type AccountError = { error: string; field?: string };

const WEAK = "Ce mot de passe est trop facile à deviner. Choisissez-en un autre.";
const COMMON = /^(?:(.)\1+|0?12345678\d*|0?987654321?0?|87654321|1234abcd|abcd1234|azerty.*|qwerty.*|motdepasse\d*|password\d*|passw0rd|iloveyou|jetaime\d*|shalom\d*|chalom\d*|eteam\d*|e-team\d*)$/i;

/** Mot de passe trop court ou trop courant ? Renvoie le message à afficher. */
export function weakPassword(password: string, email = "") {
  if (password.length < 8) return "Le mot de passe doit faire au moins 8 caractères.";
  const p = password.toLowerCase();
  return COMMON.test(p) || (email && (p === email || p === email.split("@")[0])) ? WEAK : null;
}

const signupSchema = z.object({
  role: z.enum(["eleve", "enseignant"]),
  gender: z.enum(["homme", "femme"], { message: "Indiquez si vous êtes un homme ou une femme." }),
  firstName: z.string({ message: "Indiquez votre prénom." }).trim().min(1, "Indiquez votre prénom.").max(80),
  lastName: z.string({ message: "Indiquez votre nom." }).trim().min(1, "Indiquez votre nom.").max(80),
  email: z.string({ message: "Adresse e-mail invalide." }).trim().toLowerCase().email("Adresse e-mail invalide.").max(190),
  password: z.string({ message: "Choisissez un mot de passe." }).min(8, "Le mot de passe doit faire au moins 8 caractères.").max(200),
  terms: z.literal("on", { message: "Merci d'accepter les conditions d'utilisation." }),
  /** La case acceptée parle aussi du suivi des cours vidéo (les anciennes versions de l'application ne l'envoient pas). */
  video: z.string().optional(),
});

/** Crée un compte. `raw` : les réponses du formulaire, vérifiées ici. */
export async function createAccount(raw: Record<string, unknown>): Promise<AccountError | { userId: string; role: Role; teacher: boolean }> {
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Formulaire incomplet.", field: String(parsed.error.issues[0]?.path[0] ?? "") };
  const d = parsed.data;
  const weak = weakPassword(d.password, d.email);
  if (weak) return { error: weak, field: "password" };
  if (await tooManyFromHere("inscription", 15)) return { error: TOO_MANY };

  await migrate();
  const existing = await query("SELECT id FROM users WHERE email = ?", [d.email]);
  if (existing.length) return { error: "Un compte existe déjà avec cette adresse : il suffit de se connecter.", field: "email" };

  const id = randomUUID();
  // Jamais « admin » ici : il faut d'abord prouver que l'adresse est à soi (voir changePassword)
  const role: Role = d.role;
  await execute(
    "INSERT INTO users (id, email, password_hash, first_name, last_name, gender, role, sos_opt_in, timezone, video_terms_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, IF(?, UTC_TIMESTAMP(), NULL))",
    [id, d.email, await hashPassword(d.password), d.firstName, d.lastName, d.gender, role, d.role === "enseignant" && raw.sos === "oui" ? 1 : 0, normalizeTz(String(raw.tz ?? "")), d.video === "on" ? 1 : 0],
  );
  return { userId: id, role, teacher: d.role === "enseignant" };
}

/** Après l'ouverture de la session : statistiques et e-mail de bienvenue. */
export async function welcome(userId: string, teacher: boolean) {
  const [u] = await query<{ email: string; first_name: string; last_name: string; role: Role; is_test: number }>("SELECT email, first_name, last_name, role, is_test FROM users WHERE id = ?", [userId]);
  if (!u) return;
  await trackAction("Inscription", userId, u.role === "enseignant" ? "Enseignant" : "Élève");
  if (u.role !== "admin") pushTeam(u.role === "enseignant" ? "Nouvelle inscription : enseignant" : "Nouvelle inscription", `/admin/personnes/${userId}`, { body: `${u.first_name} ${u.last_name}`, test: !!u.is_test });
  await notify(
    u.email,
    teacher ? "Bienvenue parmi les enseignants e-team !" : "Bienvenue sur e-team !",
    teacher
      ? `Bonjour ${u.first_name},

Votre compte enseignant est créé. Il reste 3 étapes pour être en ligne :

1. Mon profil : votre photo et votre présentation (c'est ce que les élèves liront pour vous choisir).
2. Mes disponibilités : les heures où vous pouvez donner cours chaque semaine.
3. Validation : l'équipe e-team vérifie votre profil puis le met en ligne. Vous êtes prévenu par e-mail.

Commencez ici :
${siteUrl()}/espace-enseignant

À très vite,
L'équipe e-team`
      : `Bonjour ${u.first_name},

Votre compte e-team est créé. Trouvez votre enseignant et réservez votre premier cours ici :
${siteUrl()}/enseignants

Votre espace élève (vos cours, vos enfants) :
${siteUrl()}/mon-compte

Quand vous avez une minute (facultatif) : complétez votre profil — pays, ville, téléphone, langues parlées, photo :
${siteUrl()}/mon-compte#profil

À très vite,
L'équipe e-team`,
  );
}

export async function authenticate(emailRaw: string, password: string): Promise<AccountError | { userId: string; email: string }> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) return { error: "Indiquez votre e-mail et votre mot de passe." };
  // Par adresse et connexion internet, puis par adresse seule (robot qui change de connexion)
  if ((await tooManyFromHere(`connexion:${email}`, 10)) || (await tooManyFromHere("connexion", 60)) || tooMany(`connexion:${email}`, 30)) return { error: SLOW_DOWN };
  await migrate();
  const [u] = await query<{ id: string; password_hash: string; status: string; role: string }>("SELECT id, password_hash, status, role FROM users WHERE email = ?", [email]);
  // Même durée quand l'adresse n'existe pas : le temps de réponse ne dit rien
  if (!u) await hashPassword(password);
  if (!u || !(await verifyPassword(password, u.password_hash))) return { error: "E-mail ou mot de passe incorrect." };
  if (u.status === "suspended") return { error: "Ce compte est suspendu. Pour en parler : contact@e-team.fr" };
  forget(`connexion:${email}`);
  return { userId: u.id, email };
}

/** Après l'ouverture de la session. */
export async function afterLogin(userId: string, email = "") {
  if (email.endsWith(TEST_DOMAIN)) await ensureDemoLesson();
  await trackAction("Connexion", userId);
  const [u] = await query<{ role: string; first_name: string; email: string }>("SELECT role, first_name, email FROM users WHERE id = ?", [userId]);
  if (u?.role !== "admin") return;
  // Une connexion à l'administration ne passe jamais inaperçue
  const when = new Intl.DateTimeFormat("fr-FR", { dateStyle: "full", timeStyle: "short", timeZone: "Europe/Paris" }).format(new Date());
  await notify(
    u.email,
    "Connexion à l'administration e-team",
    `Bonjour ${u.first_name},\n\nQuelqu'un vient de se connecter à l'administration avec votre compte :\n${when} (heure de Paris)\n\nC'est vous ? Il n'y a rien à faire.\n\nCe n'est pas vous ? Changez tout de suite votre mot de passe, cela déconnecte tous les appareils :\n${siteUrl()}/mot-de-passe-oublie\n\nL'équipe e-team`,
  );
}

/** Nouveau mot de passe, avec le lien reçu par e-mail : l'adresse est donc prouvée. */
export async function changePassword(token: string, password: string): Promise<AccountError | { userId: string }> {
  await migrate();
  const [r] = await query<{ user_id: string; email: string }>(
    "SELECT r.user_id, u.email FROM password_resets r JOIN users u ON u.id = r.user_id WHERE r.token_hash = ? AND r.used_at IS NULL AND r.expires_at > UTC_TIMESTAMP()",
    [sha256(token)],
  );
  if (!r) return { error: "Ce lien a expiré ou a déjà été utilisé. Refaites une demande." };
  const weak = weakPassword(password, r.email);
  if (weak) return { error: weak };
  await execute("UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, UTC_TIMESTAMP()) WHERE id = ?", [await hashPassword(password), r.user_id]);
  if (isAdminEmail(r.email)) await execute("UPDATE users SET role = 'admin' WHERE id = ?", [r.user_id]);
  // Les autres liens encore ouverts ne servent plus, et tous les appareils sont déconnectés
  await execute("DELETE FROM password_resets WHERE user_id = ?", [r.user_id]);
  await execute("DELETE FROM sessions WHERE user_id = ?", [r.user_id]);
  forget(`connexion:${r.email}`);
  return { userId: r.user_id };
}

/** Envoie le lien de réinitialisation. Ne dit jamais si l'adresse existe. */
export async function sendPasswordReset(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  if (tooMany(`motdepasse:${email}`, 3) || (await tooManyFromHere("motdepasse", 15))) return;
  await migrate();
  const rows = await query<{ id: string; first_name: string }>("SELECT id, first_name FROM users WHERE email = ?", [email]);
  if (!rows[0]) return;

  const token = randomBytes(32).toString("base64url");
  await execute("INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [
    sha256(token),
    rows[0].id,
    new Date(Date.now() + 3600 * 1000),
  ]);
  await notify(
    email,
    "Réinitialiser votre mot de passe e-team",
    `Bonjour ${rows[0].first_name},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) :\n${siteUrl()}/reinitialiser?jeton=${token}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.\n\nL'équipe e-team`,
  );
}
