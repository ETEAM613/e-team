import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { execute, query } from "./db";
import { migrate } from "./migrate";
import type { Gender } from "@/lib/data";

// Comptes et sessions.
// - Mots de passe : chiffrés avec scrypt + sel aléatoire (jamais stockés en clair).
// - Session : jeton aléatoire dans un cookie httpOnly ; seule son empreinte SHA-256 est en base.

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, keylen: number) => Promise<Buffer>;
const COOKIE = "eteam_session";
const SESSION_DAYS = 30;

export type Role = "eleve" | "parent" | "enseignant" | "admin";

export type CurrentUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  gender: Gender;
  role: Role;
  /** Lieu de vie (fuseau) : sert aux horaires de Chabbat et des fêtes. */
  timezone: string;
  /** Compte de démonstration (vérification Apple / Google). */
  isTest: boolean;
};

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algo, saltB64, keyB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const key = await scryptAsync(password, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(key, expected);
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Adresses e-mail qui deviennent administrateur (variable d'environnement ADMIN_EMAILS, séparées par des virgules). */
export function isAdminEmail(email: string) {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}

/** Ouvre une session et renvoie son jeton (cookie sur le site, coffre du téléphone dans l'application). */
export async function issueSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await execute("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", [sha256(token), userId, expires]);
  return { token, expires };
}

/** Jeton de la requête : cookie du site, ou en-tête « Authorization: Bearer » envoyé par l'application mobile. */
export async function requestToken() {
  const auth = (await headers()).get("authorization") ?? "";
  if (auth.startsWith("Bearer ") && auth.length > 7) return auth.slice(7).trim();
  return (await cookies()).get(COOKIE)?.value;
}

/** Pose le cookie du site avec la session de l'application (administration ouverte dans l'application). Il s'efface quand on la ferme. */
export async function openCookie(jar: Awaited<ReturnType<typeof cookies>>) {
  const token = await requestToken();
  if (token) jar.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" });
}

/** Page du site affichée à l'intérieur de l'application (qui a déjà son propre menu). */
export const insideApp = async () => ((await headers()).get("user-agent") ?? "").includes("eteam-app");

export async function createSession(userId: string) {
  const { token, expires } = await issueSession(userId);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const token = await requestToken();
  if (token) await execute("DELETE FROM sessions WHERE token_hash = ?", [sha256(token)]);
  (await cookies()).delete(COOKIE);
}

const g = globalThis as unknown as { __eteamSeen?: Map<string, number> };
const lastSeen = (g.__eteamSeen ??= new Map());

/** Retient quand la personne était là (au plus une écriture toutes les 25 s) : sert à ne pas envoyer d'e-mail à quelqu'un qui est en ligne. */
function seen(userId: string) {
  const now = Date.now();
  if (now - (lastSeen.get(userId) ?? 0) < 25_000) return;
  if (lastSeen.size > 10_000) lastSeen.clear();
  lastSeen.set(userId, now);
  void execute("UPDATE users SET last_seen_at = UTC_TIMESTAMP() WHERE id = ?", [userId]).catch(() => {});
}

/** Utilisateur connecté (ou null). Un compte suspendu est traité comme déconnecté. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await requestToken();
  if (!token || !process.env.DATABASE_URL) return null;
  await migrate();
  const rows = await query<{
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    gender: Gender;
    role: Role;
    timezone: string;
    is_test: number;
  }>(
    `SELECT u.id, u.email, u.first_name, u.last_name, u.gender, u.role, u.timezone, u.is_test
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP() AND u.status = 'active'`,
    [sha256(token)],
  );
  const u = rows[0];
  if (!u) return null;
  seen(u.id);
  return { id: u.id, email: u.email, firstName: u.first_name, lastName: u.last_name, gender: u.gender, role: u.role, timezone: u.timezone, isTest: !!u.is_test };
});

export async function requireUser(next = "/mon-compte") {
  const user = await getCurrentUser();
  if (!user) redirect(`/connexion?suite=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") redirect("/connexion?suite=/admin");
  return user;
}
