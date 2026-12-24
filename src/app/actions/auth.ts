"use server";

import { redirect } from "next/navigation";
import { afterLogin, authenticate, createAccount, sendPasswordReset, welcome } from "@/lib/server/accounts";
import { createSession, destroySession, hashPassword, sha256 } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { migrate } from "@/lib/server/migrate";

/** Résultat d'un formulaire : message, et nom de la case à corriger (affichée en rouge). */
export type FormState = { error?: string; ok?: string; field?: string; fields?: Record<string, string> } | undefined;

/** N'accepte que des redirections internes au site. */
function safeNext(value: FormDataEntryValue | null, fallback: string) {
  const v = typeof value === "string" ? value : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : fallback;
}

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  if (!process.env.DATABASE_URL) return { error: "Les inscriptions ouvrent très bientôt." };
  const raw = Object.fromEntries(["role", "gender", "firstName", "lastName", "email", "password", "terms", "video", "sos", "tz"].map((k) => [k, formData.get(k) ?? undefined]));
  const fields = { firstName: String(raw.firstName ?? ""), lastName: String(raw.lastName ?? ""), email: String(raw.email ?? "") };
  const res = await createAccount(raw);
  if ("error" in res) return { ...res, fields };
  await createSession(res.userId);
  await welcome(res.userId, res.teacher);
  redirect(res.teacher ? "/espace-enseignant" : "/enseignants");
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  if (!process.env.DATABASE_URL) return { error: "Les connexions ouvrent très bientôt." };
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const res = await authenticate(email, String(formData.get("password") ?? ""));
  if ("error" in res) return { ...res, fields: { email } };
  await createSession(res.userId);
  await afterLogin(res.userId, res.email);
  redirect(safeNext(formData.get("suite"), "/mon-compte"));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const done: FormState = { ok: "Si un compte existe avec cette adresse, un e-mail vient de vous être envoyé." };
  if (!email) return { error: "Indiquez votre adresse e-mail." };

  await sendPasswordReset(email);
  return done;
}

export async function resetPassword(_: FormState, formData: FormData): Promise<FormState> {
  const token = String(formData.get("jeton") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Le mot de passe doit faire au moins 8 caractères." };

  await migrate();
  const rows = await query<{ user_id: string }>(
    "SELECT user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP()",
    [sha256(token)],
  );
  if (!rows[0]) return { error: "Ce lien a expiré ou a déjà été utilisé. Refaites une demande." };

  await execute("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(password), rows[0].user_id]);
  await execute("UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE token_hash = ?", [sha256(token)]);
  await execute("DELETE FROM sessions WHERE user_id = ?", [rows[0].user_id]);
  await createSession(rows[0].user_id);
  redirect("/mon-compte");
}
