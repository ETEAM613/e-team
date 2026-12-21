"use server";
import { trackAction } from "@/lib/server/analytics";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/server/auth";
import { execute } from "@/lib/server/db";
import { migrate } from "@/lib/server/migrate";
import { adminEmails, notify, siteUrl } from "@/lib/server/mail";
import type { FormState } from "./auth";
import { CONTACT_SUBJECTS } from "@/lib/site";



/** Formulaire de contact : enregistré en base (visible dans l'administration) et envoyé par e-mail à l'équipe. */
export async function sendContact(_: FormState, formData: FormData): Promise<FormState> {
  // Champ piège invisible : rempli uniquement par les robots.
  if (String(formData.get("website") ?? "")) return { ok: "Merci, votre message a bien été envoyé." };

  const name = String(formData.get("name") ?? "").trim().slice(0, 120);
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 190);
  const phone = String(formData.get("phone") ?? "").trim().slice(0, 30);
  const subjectRaw = String(formData.get("subject") ?? "");
  const subject = CONTACT_SUBJECTS.includes(subjectRaw) ? subjectRaw : CONTACT_SUBJECTS[0];
  const message = String(formData.get("message") ?? "").trim().slice(0, 5000);

  if (name.length < 2) return { error: "Indiquez votre nom.", field: "name" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Indiquez une adresse e-mail valide.", field: "email" };
  if (message.length < 10) return { error: "Écrivez votre message (10 caractères minimum).", field: "message" };

  if (process.env.DATABASE_URL) {
    await migrate();
    await execute("INSERT INTO contact_messages (id, name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?, ?)", [
      randomUUID(),
      name,
      email,
      phone || null,
      subject,
      message,
    ]);
  }
  const team = [...new Set([process.env.SMTP_USER, ...adminEmails()].filter((e): e is string => !!e))];
  await notify(
    team,
    `📩 Contact e-team : ${subject} (${name})`,
    `Nouveau message reçu sur le site :\n\nNom : ${name}\nE-mail : ${email}${phone ? `\nTéléphone : ${phone}` : ""}\nSujet : ${subject}\n\n${message}\n\nPour répondre, écrivez directement à ${email}.\nTous les messages : ${siteUrl()}/admin#contact`,
  );
  await notify(
    email,
    "Nous avons bien reçu votre message",
    `Bonjour ${name},\n\nMerci pour votre message. L'équipe e-team vous répond au plus vite.\n\nVotre message :\n« ${message} »\n\nL'équipe e-team`,
  );
  await trackAction("Message de contact", null, subject || undefined);
  return { ok: "Merci, votre message a bien été envoyé. Nous vous répondons au plus vite (une copie vous a été envoyée par e-mail)." };
}

/** Administration : marquer un message de contact comme traité (ou non). */
export async function setContactHandled(id: string, handled: boolean) {
  await requireAdmin();
  await execute("UPDATE contact_messages SET handled = ? WHERE id = ?", [handled ? 1 : 0, id]);
  revalidatePath("/admin");
}
