import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { blockText, failText } from "@/lib/server/app-texts";
import { nowMs } from "@/lib/server/clock";
import { engagementOf } from "@/lib/server/engagement";
import { askSos, myCurrentSos, openSosForTeacher, SOS_EXPIRE_MINUTES, sosRecipients, sosTeacherProfile } from "@/lib/server/sos";

export const OPTIONS = options;

const FRESH = 25 * 60_000;

/** Écran SOS : ma demande (élève), ou les demandes en attente (enseignant). */
export const GET = withUser(async (user) => {
  if (user.role === "enseignant") {
    const profile = await sosTeacherProfile(user);
    const requests = await openSosForTeacher(user);
    return json({
      role: "teacher",
      approved: profile?.status === "approved",
      on: !!profile?.available_now,
      requests: requests.map((r) => ({ id: r.id, name: r.studentFirstName, subject: r.question, durationMin: r.durationMin, at: r.createdAt.toISOString() })),
    });
  }
  const [current, eng, teachers] = await Promise.all([myCurrentSos(user.id), engagementOf(user), sosRecipients(user.gender, user)]);
  const taken = current?.status === "taken" && current.lessonId && nowMs() - current.createdAt.getTime() < FRESH;
  return json({
    role: "student",
    teachers: teachers.length,
    minutes: SOS_EXPIRE_MINUTES,
    current: current?.status === "open" ? { id: current.id, subject: current.question, durationMin: current.durationMin, endsAt: new Date(current.createdAt.getTime() + SOS_EXPIRE_MINUTES * 60_000).toISOString() } : null,
    accepted: taken ? { lessonId: current.lessonId, name: current.teacherName } : null,
    block: eng.block && current?.status !== "open" ? blockText(eng.block) : null,
  });
});

export const POST = withUser(async (user, request) => {
  const b = await body(request);
  const r = await askSos(user, Number(b.duration), str(b.subject));
  return "code" in r ? json({ error: failText(r), code: r.code }, 400) : json(r);
});
