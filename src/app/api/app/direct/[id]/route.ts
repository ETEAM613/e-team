import { json, options, withVisitor } from "@/lib/server/app-api";
import { liveCard } from "@/lib/server/app-cards";
import { getLive } from "@/lib/server/live";
import { liveFor } from "@/lib/server/live-room";

export const OPTIONS = options;

export const GET = withVisitor<{ id: string }>(async (user, _request, { id }) => {
  const live = user?.isTest ? null : await getLive(id, user?.id ?? null);
  const mine = live && liveFor(live, user);
  if (!live || !mine?.visible) return json({ error: "Ce cours en direct n'est pas disponible." }, 404);
  return json({
    ...liveCard(live),
    description: live.description,
    // La fiche n'existe que pour un enseignant du même public
    teacherSlug: live.audience === (user?.gender ?? "homme") ? live.teacherSlug : null,
    people: live.registered,
    status: live.status,
    isTeacher: mine.isTeacher,
    canJoin: mine.canJoin,
    open: mine.open,
    finished: mine.finished,
  });
});
