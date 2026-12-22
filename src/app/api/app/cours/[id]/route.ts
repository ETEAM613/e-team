import { json, options, withUser } from "@/lib/server/app-api";
import { hasReview, isOpen, modesFor } from "@/lib/server/classroom";
import { nowMs } from "@/lib/server/clock";
import { lessonForUser, lessonState, type Outcome } from "@/lib/server/lessons";

export const OPTIONS = options;

const DONE: Record<Outcome, string> = { done: "Le cours a eu lieu", early: "Terminé en avance", student_absent: "Élève absent", teacher_absent: "Enseignant absent" };

export const GET = withUser<{ id: string }>(async (user, _request, { id }) => {
  const l = await lessonForUser(id, user);
  if (!l) return json({ error: "Ce cours est introuvable." }, 404);
  const now = nowMs();
  const start = l.startsAt.getTime();
  const booked = l.status === "booked";
  const participant = l.iAmTeacher || l.iAmStudent;
  const started = booked && participant && now >= start;
  const mine = l.iAmTeacher ? l.teacherOutcome : l.studentOutcome;
  const open = isOpen(l, now) && participant && !mine;
  const state = lessonState(l, now);
  return json({
    id: l.id,
    startsAt: l.startsAt.toISOString(),
    durationMin: l.durationMin,
    subject: l.subject,
    with: l.iAmTeacher ? (l.childName ? `${l.childName} (${l.studentName})` : l.studentName) : l.teacherName,
    teacherSlug: l.iAmTeacher ? null : l.teacherSlug,
    childName: l.childName,
    state: { key: state.key, label: state.label },
    open,
    modes: open ? modesFor(l) : [],
    /** L'élève a choisi de téléphoner : l'enseignant attend son appel. */
    calledBy: open && l.iAmTeacher && l.mode && l.mode !== "video" ? l.mode : null,
    canCancel: booked && participant && now < start,
    outcome: mine ? DONE[mine] : null,
    report:
      started && !mine
        ? {
            minutes: l.startedAt ? Math.max(1, Math.min(l.durationMin, Math.round((now - l.startedAt.getTime()) / 60_000))) : l.durationMin,
            options: [
              { value: "done", label: "Le cours a eu lieu" },
              { value: "early", label: "Terminé en avance" },
              l.iAmTeacher ? { value: "student_absent", label: "L'élève n'est pas venu" } : { value: "teacher_absent", label: "L'enseignant n'est pas venu" },
            ],
          }
        : null,
    review: started && l.iAmStudent && !(await hasReview(l.id)),
  });
});
