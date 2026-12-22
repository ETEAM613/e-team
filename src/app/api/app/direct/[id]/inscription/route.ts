import { body, json, options, withUser } from "@/lib/server/app-api";
import { joinLive, leaveLive } from "@/lib/server/live-room";

export const OPTIONS = options;

/** { on: true } pour s'inscrire, { on: false } pour se désinscrire. */
export const POST = withUser<{ id: string }>(async (user, request, { id }) => {
  if ((await body(request)).on === false) {
    await leaveLive(user, id);
    return json({ ok: true });
  }
  const r = await joinLive(user, id);
  return "code" in r ? json({ error: r.error }, 400) : json(r);
});
