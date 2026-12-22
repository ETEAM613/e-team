import { sendPasswordReset } from "@/lib/server/accounts";
import { body, json, open, options, tooMany } from "@/lib/server/app-api";

export const OPTIONS = options;

export const POST = open(async (request) => {
  const email = String((await body(request)).email ?? "").trim().toLowerCase().slice(0, 190);
  if (!email) return json({ error: "Indiquez votre adresse e-mail." }, 400);
  // Même réponse dans tous les cas : ne révèle pas si l'adresse existe
  if (!tooMany(`motdepasse:${email}`, 3)) await sendPasswordReset(email);
  return json({ ok: "Si un compte existe avec cette adresse, un e-mail vient de vous être envoyé." });
});
