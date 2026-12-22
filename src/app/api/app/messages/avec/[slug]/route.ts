import { json, options, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { openChatWith } from "@/lib/server/chat";

export const OPTIONS = options;

/** « Écrire à cet enseignant » : la conversation existante, ou une nouvelle si c'est permis. */
export const GET = withUser<{ slug: string }>(async (user, _request, { slug }) => {
  const r = await openChatWith(user, slug);
  return "code" in r ? json({ error: failText(r) }, 400) : json({ id: r.conversationId, name: r.row.display_name });
});
