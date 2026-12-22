import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { reportChat } from "@/lib/server/chat";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, request, { id }) => {
  const b = await body(request);
  const r = await reportChat(user, { conversationId: id, reason: str(b.reason), details: str(b.details), block: b.block === true });
  return "code" in r ? json({ error: failText(r) }, 400) : json(r);
});
