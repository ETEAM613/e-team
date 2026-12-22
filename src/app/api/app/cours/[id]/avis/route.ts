import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { review } from "@/lib/server/classroom";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, request, { id }) => {
  const b = await body(request);
  const r = await review(user, id, { stars: Number(b.stars), comment: str(b.comment), platform: "" });
  return "code" in r ? json({ error: failText(r) }, 400) : json(r);
});
