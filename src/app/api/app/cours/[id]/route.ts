import { json, options, withUser } from "@/lib/server/app-api";
import { nowMs } from "@/lib/server/clock";
import { lessonForUser, lessonState } from "@/lib/server/lessons";

export const OPTIONS = options;

const OPENS_BEFORE = 10 * 60_000;
const CLOSES_AFTER = 30 * 60_000;

export const GET = withUser<{ id: string }>(async (user, _request, { id }) => {
  const l = await lessonForUser(id, user);
  if (!l) return json({ error: "Ce cours est introuvable." }, 404);
  const now = nowMs();
  const start = l.startsAt.getTime();
  const booked = l.status === "booked";
  return json({
    id: l.id,
    startsAt: l.startsAt.toISOString(),
    durationMin: l.durationMin,
    subject: l.subject,
    with: l.iAmTeacher ? (l.childName ? `${l.childName} (${l.studentName})` : l.studentName) : l.teacherName,
    teacherSlug: l.iAmTeacher ? null : l.teacherSlug,
    childName: l.childName,
    state: { key: lessonState(l, now).key, label: lessonState(l, now).label },
    open: booked && now >= start - OPENS_BEFORE && now <= start + l.durationMin * 60_000 + CLOSES_AFTER,
    canCancel: booked && now < start,
  });
});
