import { json, options, withUser } from "@/lib/server/app-api";
import { markRead } from "@/lib/server/chat";
import { getConversationForUser, getThread, listConversations } from "@/lib/server/messages";
import { blockState } from "@/lib/server/safety";
import { REPORT_REASONS } from "@/lib/site";

export const OPTIONS = options;

const SHOWN = 300;

/** Une conversation ; les messages reçus deviennent « lus ». */
export const GET = withUser<{ id: string }>(async (user, _request, { id }) => {
  const conv = await getConversationForUser(user, id);
  if (!conv) return json({ error: "Cette conversation est introuvable." }, 404);
  await markRead(user, id);
  const iAmStudent = conv.student_id === user.id;
  const [list, thread, block] = await Promise.all([listConversations(user), getThread(user, id), blockState(user.id, iAmStudent ? conv.teacher_user : conv.student_id)]);
  const c = list.find((x) => x.id === id);
  return json({
    id,
    name: c?.otherName ?? "",
    teacherSlug: (iAmStudent && c?.teacherSlug) || null,
    block,
    /** Conversation avec l'équipe : ni blocage ni signalement. */
    team: !!c?.team,
    messages: thread.slice(-SHOWN).map((m) => ({ id: m.id, mine: m.mine, body: m.body, at: m.createdAt.toISOString(), state: m.mine ? m.state : null })),
    reasons: REPORT_REASONS,
  });
});
