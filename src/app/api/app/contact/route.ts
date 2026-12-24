import { body, json, open, options, str, tooMany } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { getCurrentUser } from "@/lib/server/auth";
import { contactTeam } from "@/lib/server/contact";
import { CONTACT_SUBJECTS, whatsappLink } from "@/lib/site";

export const OPTIONS = options;

export const GET = open(async () => json({ subjects: CONTACT_SUBJECTS, whatsapp: whatsappLink() }));

/** Message à l'équipe, avec ou sans compte. */
export const POST = open(async (request) => {
  const b = await body(request);
  const user = await getCurrentUser();
  const email = str(b.email);
  if (tooMany(`contact:${user?.id ?? email.trim().toLowerCase()}`, 5)) return json({ error: "Plusieurs messages viennent déjà d'être envoyés. L'équipe répond au plus vite." }, 429);
  const r = await contactTeam({ name: str(b.name), email, phone: str(b.phone), subject: str(b.subject), message: str(b.message) }, user?.id ?? null);
  return "code" in r ? json({ error: failText(r), field: r.field }, 400) : json(r);
});
