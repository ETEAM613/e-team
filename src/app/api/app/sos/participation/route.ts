import { body, json, options, withUser } from "@/lib/server/app-api";
import { joinSos } from "@/lib/server/sos";

export const OPTIONS = options;

export const POST = withUser(async (user, request) => {
  if (user.role !== "enseignant") return json({ error: "Réservé aux enseignants." }, 403);
  await joinSos(user, (await body(request)).on === true);
  return json({ ok: true });
});
