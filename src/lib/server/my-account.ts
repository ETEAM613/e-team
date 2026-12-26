import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { STUDENT_LANGUAGES } from "@/lib/data";
import { normalizeTz } from "@/lib/time";
import { verifyPassword, type CurrentUser } from "./auth";
import type { Fail } from "./fail";
import { execute, query } from "./db";
import { deleteAccount } from "./delete-account";
import { TOO_MANY, tooMany } from "./limits";

// Enfants, profil et suppression du compte : mêmes règles pour le site et pour l'application mobile.

export const PHOTO_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
export const PHOTO_MAX = 600_000;

export type Child = { id: string; first_name: string; age: number; gender: "garcon" | "fille"; level: string };

export const childrenOf = (userId: string) => query<Child>("SELECT id, first_name, age, gender, level FROM children WHERE parent_id = ? ORDER BY created_at", [userId]);

const childSchema = z.object({
  firstName: z.string({ message: "Il manque le prénom de l'enfant." }).trim().min(1, "Il manque le prénom de l'enfant.").max(80),
  age: z.coerce.number({ message: "Âge entre 3 et 17 ans." }).int("Âge entre 3 et 17 ans.").min(3, "Âge entre 3 et 17 ans.").max(17, "Âge entre 3 et 17 ans."),
  gender: z.enum(["garcon", "fille"], { message: "Est-ce un garçon ou une fille ?" }),
  level: z.enum(["Débutant", "Intermédiaire", "Avancé"]).default("Débutant"),
});

export async function addChildTo(user: CurrentUser, input: Record<string, unknown>): Promise<{ id: string; firstName: string } | (Fail & { field: string })> {
  const parsed = childSchema.safeParse(input);
  if (!parsed.success) return { code: "child", error: parsed.error.issues[0].message, field: String(parsed.error.issues[0].path[0] ?? "") };
  const c = parsed.data;
  const id = randomUUID();
  await execute("INSERT INTO children (id, parent_id, first_name, age, gender, level) VALUES (?, ?, ?, ?, ?, ?)", [id, user.id, c.firstName, c.age, c.gender, c.level]);
  return { id, firstName: c.firstName };
}

export const removeChildFrom = (user: CurrentUser, childId: string) => execute("DELETE FROM children WHERE id = ? AND parent_id = ?", [childId, user.id]);

export type MyProfile = { photo: string; timezone: string; city: string; phone: string; languages: string[]; saved: boolean };

export async function profileOf(userId: string): Promise<MyProfile> {
  const [r] = await query<{ photo: string | null; timezone: string; city: string | null; phone: string | null; languages: string | null; profile_saved_at: Date | null }>(
    "SELECT photo, timezone, city, phone, languages, profile_saved_at FROM users WHERE id = ?",
    [userId],
  );
  return {
    photo: r?.photo ?? "",
    timezone: normalizeTz(r?.timezone),
    city: r?.city ?? "",
    phone: r?.phone ?? "",
    languages: (r?.languages ?? "").split(",").filter(Boolean),
    saved: !!r?.profile_saved_at,
  };
}

/** Une photo vide garde la photo actuelle. */
export async function saveProfile(user: CurrentUser, p: { timezone: string; city: string; phone: string; languages: string[]; photo: string }): Promise<{ ok: true } | (Fail & { field: string })> {
  const city = p.city.trim().slice(0, 80);
  const phone = p.phone.trim();
  if (phone && !/^\+?[0-9 ().-]{6,25}$/.test(phone)) return { code: "phone", error: "Ce numéro de téléphone ne semble pas valide.", field: "phone" };
  const languages = STUDENT_LANGUAGES.filter((l) => p.languages.includes(l));
  const photo = PHOTO_RE.test(p.photo) && p.photo.length < PHOTO_MAX ? p.photo : null;
  await execute("UPDATE users SET timezone = ?, city = ?, phone = ?, languages = ?, photo = COALESCE(?, photo), profile_saved_at = UTC_TIMESTAMP() WHERE id = ?", [
    normalizeTz(p.timezone),
    city || null,
    phone || null,
    languages.join(",") || null,
    photo,
    user.id,
  ]);
  return { ok: true };
}

/** Suppression demandée par la personne elle-même, avec son mot de passe. */
export async function deleteOwnAccount(user: CurrentUser, password: string): Promise<{ ok: true } | Fail> {
  if (user.role === "admin") return { code: "admin", error: "Un compte administrateur ne peut pas être supprimé ici." };
  if (tooMany(`suppression:${user.id}`, 8)) return { code: "slow", error: TOO_MANY };
  const [u] = await query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!u || !(await verifyPassword(password, u.password_hash))) return { code: "password", error: "Mot de passe incorrect." };
  try {
    await deleteAccount(user);
  } catch (err) {
    console.error("[e-team] suppression de compte :", err);
    return { code: "delete_failed", error: "La suppression n'a pas pu se faire et votre compte existe toujours. Réessayez, ou écrivez-nous à contact@e-team.fr : nous le ferons pour vous." };
  }
  return { ok: true };
}
