import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { enterRoom, start } from "@/lib/server/classroom";
import { lessonForUser } from "@/lib/server/lessons";

export const OPTIONS = options;

/** Commence le cours : renvoie la salle vidéo, ou l'adresse à ouvrir (WhatsApp, téléphone). */
export const POST = withUser<{ id: string }>(async (user, request, { id }) => {
  const r = await start(user, id, str((await body(request)).mode));
  if ("code" in r) return json({ error: failText(r) }, 400);
  if (r.href) return json({ href: r.href, room: null });
  const l = await lessonForUser(id, user);
  return l ? json({ href: null, room: await enterRoom(l, user) }) : json({ error: "Ce cours est introuvable." }, 404);
});
