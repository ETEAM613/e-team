"use server";

import { redirect } from "next/navigation";
import { destroySession, requireAdmin, requireUser, verifyPassword } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { deleteAccount } from "@/lib/server/delete-account";
import { resetTestAccounts } from "@/lib/server/test-accounts";
import type { FormState } from "./auth";

export async function deleteMyAccount(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/supprimer-mon-compte");
  if (user.role === "admin") return { error: "Un compte administrateur ne peut pas être supprimé ici." };
  if (formData.get("sure") !== "on") return { error: "Cochez la case pour confirmer." };
  const [u] = await query<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!u || !(await verifyPassword(String(formData.get("password") ?? ""), u.password_hash))) return { error: "Mot de passe incorrect." };
  try {
    await deleteAccount(user);
  } catch (err) {
    console.error("[e-team] suppression de compte :", err);
    return { error: "La suppression n'a pas pu se faire et votre compte existe toujours. Réessayez, ou écrivez-nous à contact@e-team.fr : nous le ferons pour vous." };
  }
  await destroySession();
  redirect("/supprimer-mon-compte?fait=1");
}

export type TestAccountsState = { student: { email: string; password: string }; teacher: { email: string; password: string } } | undefined;

export async function createTestAccounts(): Promise<TestAccountsState> {
  await requireAdmin();
  return resetTestAccounts();
}
