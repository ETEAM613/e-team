import { body, json, options, withUser } from "@/lib/server/app-api";
import { setBlock } from "@/lib/server/chat";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, request, { id }) => {
  const ok = await setBlock(user, id, (await body(request)).on === true);
  return ok ? json({ ok }) : json({ error: "Cette conversation est introuvable." }, 404);
});
