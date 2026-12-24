import { body, json, options, withUser } from "@/lib/server/app-api";
import { getLive } from "@/lib/server/live";
import { enterLive } from "@/lib/server/live-room";
import { videoTerms } from "@/lib/server/watch";
import { VIDEO_TERMS } from "@/lib/video-terms";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, request, { id }) => {
  if ((await body(request)).terms === true) await videoTerms(user.id, true);
  const live = user.isTest ? null : await getLive(id, user.id);
  const room = live && (await enterLive(user, live));
  if (room === "terms") return json({ room: null, terms: VIDEO_TERMS.tu });
  return room ? json({ room }) : json({ error: "La salle n'est pas ouverte pour l'instant." }, 400);
});
