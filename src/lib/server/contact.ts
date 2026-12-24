import "server-only";
import { randomUUID } from "node:crypto";
import { CONTACT_SUBJECTS } from "@/lib/site";
import { trackAction } from "./analytics";
import { execute } from "./db";
import { adminEmails, notify, siteUrl } from "./mail";
import { pushTeam } from "./push-team";
import { migrate } from "./migrate";

// Message à l'équipe : mêmes règles pour le site et pour l'application mobile.

export async function contactTeam(p: { name: string; email: string; phone: string; subject: string; message: string }, userId: string | null = null): Promise<{ ok: true } | { code: string; error: string; field: string }> {
  const name = p.name.trim().slice(0, 120);
  const email = p.email.trim().toLowerCase().slice(0, 190);
  const phone = p.phone.trim().slice(0, 30);
  const subject = CONTACT_SUBJECTS.includes(p.subject) ? p.subject : CONTACT_SUBJECTS[0];
  const message = p.message.trim().slice(0, 5000);

  if (name.length < 2) return { code: "contact_name", error: "Indiquez votre nom.", field: "name" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { code: "contact_email", error: "Indiquez une adresse e-mail valide.", field: "email" };
  if (message.length < 10) return { code: "contact_message", error: "Écrivez votre message (10 caractères minimum).", field: "message" };

  if (process.env.DATABASE_URL) {
    await migrate();
    await execute("INSERT INTO contact_messages (id, name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?, ?)", [randomUUID(), name, email, phone || null, subject, message]);
  }
  const team = [...new Set([process.env.SMTP_USER, ...adminEmails()].filter((e): e is string => !!e))];
  pushTeam("Nouveau message de la page Contact", "/admin/messages", { body: `De ${name}` });
  await notify(
    team,
    `📩 Contact e-team : ${subject} (${name})`,
    `Nouveau message reçu sur le site :\n\nNom : ${name}\nE-mail : ${email}${phone ? `\nTéléphone : ${phone}` : ""}\nSujet : ${subject}\n\n${message}\n\nPour répondre, écrivez directement à ${email}.\nTous les messages : ${siteUrl()}/admin/messages`,
  );
  await notify(
    email,
    "Nous avons bien reçu votre message",
    `Bonjour ${name},\n\nMerci pour votre message. L'équipe e-team vous répond au plus vite.\n\nVotre message :\n« ${message} »\n\nL'équipe e-team`,
  );
  await trackAction("Message de contact", userId, subject);
  return { ok: true };
}
