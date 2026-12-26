"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/auth";
import { contactTeam } from "@/lib/server/contact";
import { execute } from "@/lib/server/db";
import { TOO_MANY, tooMany, tooManyFromHere } from "@/lib/server/limits";
import type { FormState } from "./auth";

/** Formulaire de contact : enregistré en base (visible dans l'administration) et envoyé par e-mail à l'équipe. */
export async function sendContact(_: FormState, formData: FormData): Promise<FormState> {
  // Champ piège invisible : rempli uniquement par les robots.
  if (String(formData.get("website") ?? "")) return { ok: "Merci, votre message a bien été envoyé." };

  const text = (k: string) => String(formData.get(k) ?? "");
  if (tooMany(`contact:${text("email").trim().toLowerCase()}`, 5) || (await tooManyFromHere("contact", 8))) return { error: TOO_MANY };
  const r = await contactTeam({ name: text("name"), email: text("email"), phone: text("phone"), subject: text("subject"), message: text("message") });
  if ("code" in r) return { error: r.error, field: r.field };
  return { ok: "Merci, votre message a bien été envoyé. Nous vous répondons au plus vite (une copie vous a été envoyée par e-mail)." };
}

/** Administration : marquer un message de contact comme traité (ou non). */
export async function setContactHandled(id: string, handled: boolean) {
  await requireAdmin();
  await execute("UPDATE contact_messages SET handled = ? WHERE id = ?", [handled ? 1 : 0, id]);
  revalidatePath("/admin", "layout");
}
