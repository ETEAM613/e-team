import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { sendChat } from "@/lib/server/chat";
import { listConversations } from "@/lib/server/messages";

export const OPTIONS = options;

export const GET = withUser(async (user) => {
  const list = await listConversations(user);
  return json({
    conversations: list.map((c) => ({ id: c.id, name: c.otherName, teacherSlug: (c.iAmStudent && c.teacherSlug) || null, last: c.lastBody?.slice(0, 120) ?? "", lastAt: c.lastAt.toISOString(), unread: c.unread, state: c.lastState })),
  });
});

/** Envoie un message : dans une conversation, ou le premier à un enseignant ou à un binôme. */
export const POST = withUser(async (user, request) => {
  const b = await body(request);
  const r = await sendChat(user, { conversationId: str(b.conversation), teacher: str(b.teacher), binome: str(b.binome), body: str(b.body) });
  return "code" in r ? json({ error: failText(r), code: r.code }, 400) : json(r);
});
