"use server";

import { redirect } from "next/navigation";
import { destroySession, requireAdmin, requireUser } from "@/lib/server/auth";
import { deleteOwnAccount } from "@/lib/server/my-account";
import { resetTestAccounts } from "@/lib/server/test-accounts";
import type { FormState } from "./auth";

export async function deleteMyAccount(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/supprimer-mon-compte");
  if (formData.get("sure") !== "on") return { error: "Cochez la case pour confirmer." };
  const r = await deleteOwnAccount(user, String(formData.get("password") ?? ""));
  if ("code" in r) return { error: r.error };
  await destroySession();
  redirect("/supprimer-mon-compte?fait=1");
}

export type TestAccountsState = { student: { email: string; password: string }; teacher: { email: string; password: string } } | undefined;

export async function createTestAccounts(): Promise<TestAccountsState> {
  await requireAdmin();
  return resetTestAccounts();
}
