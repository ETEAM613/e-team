import { json, options, withUser } from "@/lib/server/app-api";
import { getLive } from "@/lib/server/live";
import { enterLive } from "@/lib/server/live-room";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, _request, { id }) => {
  const live = user.isTest ? null : await getLive(id, user.id);
  const room = live && (await enterLive(user, live));
  return room ? json({ room }) : json({ error: "La salle n'est pas ouverte pour l'instant." }, 400);
});
