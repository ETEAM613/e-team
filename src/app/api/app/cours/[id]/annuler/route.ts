import { json, options, withUser } from "@/lib/server/app-api";
import { cancel } from "@/lib/server/booking";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, _request, { id }) => {
  const r = await cancel(user, id);
  if (r === "denied") return json({ error: "Ce cours ne peut plus être annulé." }, 400);
  // Déjà annulé : le résultat voulu est là
  return json({ ok: true });
});
