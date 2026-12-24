import { json, options, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { openBinomeChat } from "@/lib/server/binome";

export const OPTIONS = options;

/** « Proposer d'étudier ensemble » : la conversation existante, ou une nouvelle. */
export const GET = withUser<{ id: string }>(async (user, _request, { id }) => {
  const r = await openBinomeChat(user, id);
  return "code" in r ? json({ error: failText(r) }, 400) : json({ id: r.conversationId, name: r.name });
});
