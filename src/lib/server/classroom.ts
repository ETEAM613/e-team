import "server-only";
import { revalidatePath } from "next/cache";
import type { CurrentUser } from "./auth";
import type { Fail } from "./fail";
import { nowMs } from "./clock";
import { dailyEnabled, ensureRoom, meetingToken } from "./daily";
import { execute, query } from "./db";
import type { lessonForUser } from "./lessons";
import { migrate } from "./migrate";
import { videoTerms } from "./watch";
import { pushTeam } from "./push-team";

// Déroulement d'un cours (commencer, salle vidéo, fin, avis) : mêmes règles pour le site et pour l'application mobile.

export const OPENS_BEFORE = 10 * 60_000;
export const CLOSES_AFTER = 30 * 60_000;

const no = (code: string, error: string): Fail => ({ code, error });

type Lesson = NonNullable<Awaited<ReturnType<typeof lessonForUser>>>;

/** Le cours est-il ouvert (de 10 minutes avant à 30 minutes après) ? */
export function isOpen(l: Pick<Lesson, "startsAt" | "durationMin" | "status">, now = nowMs()) {
  const start = l.startsAt.getTime();
  return l.status === "booked" && now >= start - OPENS_BEFORE && now <= start + l.durationMin * 60_000 + CLOSES_AFTER;
}

/** Moyens proposés à cette personne. L'enseignant ne lance que la vidéo : c'est l'élève qui l'appelle. */
export function modesFor(l: Lesson) {
  const modes = (l.callModes.length ? l.callModes : (["video"] as Lesson["callModes"])).filter((m) => m !== "video" || dailyEnabled());
  return l.iAmTeacher ? modes.filter((m) => m === "video") : l.iAmStudent ? modes : [];
}

/** Salle vidéo du cours, avec un accès au nom de la personne ; « terms » si la case n'est pas encore cochée. */
export async function enterRoom(l: Lesson, user: CurrentUser): Promise<{ url: string; token: string } | "terms"> {
  if (!(await videoTerms(user.id))) return "terms";
  const r = await ensureRoom(l.id, l.startsAt, l.durationMin);
  if (!l.dailyRoom) await execute("UPDATE lessons SET daily_room = ?, mode = 'video', started_at = COALESCE(started_at, UTC_TIMESTAMP()) WHERE id = ?", [r.name, l.id]);
  const token = await meetingToken(r.name, `${user.firstName} ${user.lastName}`, l.iAmTeacher, new Date(l.startsAt.getTime() + l.durationMin * 60_000 + CLOSES_AFTER));
  return { url: r.url, token };
}

type LessonCtx = {
  student_id: string;
  teacher_user: string | null;
  starts_at: Date;
  duration_min: number;
  status: string;
  call_modes: string;
  teacher_phone: string | null;
};

async function lessonCtx(lessonId: string, userId: string) {
  const [l] = await query<LessonCtx>(
    `SELECT l.student_id, t.user_id AS teacher_user, l.starts_at, l.duration_min, l.status, t.call_modes, t.phone AS teacher_phone
       FROM lessons l JOIN teacher_profiles t ON t.id = l.teacher_profile_id WHERE l.id = ?`,
    [lessonId],
  );
  if (!l || (l.student_id !== userId && l.teacher_user !== userId)) return null;
  return l;
}

/** Démarre le cours avec le moyen choisi ; `href` = adresse à ouvrir (WhatsApp ou téléphone), null pour la vidéo. */
export async function start(user: CurrentUser, lessonId: string, mode: string): Promise<{ href: string | null } | Fail> {
  const l = await lessonCtx(lessonId, user.id);
  if (!l || l.status !== "booked") return no("no_lesson", "Cours introuvable.");

  const begins = new Date(l.starts_at).getTime();
  if (nowMs() < begins - OPENS_BEFORE) return no("early", "Le cours ouvre 10 minutes avant l'heure prévue.");
  if (nowMs() > begins + l.duration_min * 60_000 + CLOSES_AFTER) return no("late", "L'heure de ce cours est passée.");

  let modes: string[] = ["video"];
  try {
    modes = JSON.parse(l.call_modes);
  } catch {}
  if (!modes.includes(mode)) return no("mode", "Ce moyen n'est pas proposé par l'enseignant.");
  if (mode === "video" && !dailyEnabled()) return no("no_video", "La vidéo e-team n'est pas encore activée.");
  if (mode !== "video" && !l.teacher_phone) return no("no_phone", "Numéro de l'enseignant indisponible.");

  await execute("UPDATE lessons SET mode = ?, started_at = COALESCE(started_at, UTC_TIMESTAMP()) WHERE id = ?", [mode, lessonId]);
  revalidatePath(`/cours/${lessonId}`);

  const digits = (l.teacher_phone ?? "").replace(/\D/g, "");
  return { href: mode === "whatsapp" ? `https://wa.me/${digits}` : mode === "phone" ? `tel:+${digits}` : null };
}

const OUTCOMES = ["done", "early", "student_absent", "teacher_absent"];

/** Fin du cours : chacun indique ce qui s'est passé (base de la comptabilité et du paiement des enseignants). */
export async function finish(user: CurrentUser, lessonId: string, outcome: string, duration: number): Promise<{ ok: true } | Fail> {
  const l = await lessonCtx(lessonId, user.id);
  if (!l || l.status !== "booked") return no("no_lesson", "Cours introuvable.");
  if (nowMs() < new Date(l.starts_at).getTime()) return no("not_started", "Le cours n'a pas encore commencé.");

  if (!OUTCOMES.includes(outcome)) return no("outcome", "Indiquez comment s'est passé le cours.");
  let minutes: number | null = null;
  if (outcome === "done" || outcome === "early") {
    minutes = Math.round(duration);
    if (!minutes || minutes < 1 || minutes > l.duration_min + 60) return no("minutes", "Indiquez la durée réelle du cours, en minutes.");
  }

  const who = l.teacher_user === user.id ? "teacher" : "student";
  await execute(`UPDATE lessons SET ${who}_outcome = ?, ${who}_minutes = ? WHERE id = ?`, [outcome, minutes, lessonId]);
  if (outcome === "student_absent" || outcome === "teacher_absent") pushTeam(outcome === "student_absent" ? "Un élève était absent" : "Un enseignant était absent", "/admin/cours", { body: `Signalé par ${user.firstName} ${user.lastName}`, test: user.isTest });
  for (const path of [`/cours/${lessonId}`, "/mon-compte", "/espace-enseignant", "/admin"]) revalidatePath(path);
  return { ok: true };
}

/** Avis de l'élève après un cours : visible UNIQUEMENT par les administrateurs (ni l'enseignant, ni le public). */
export async function review(user: CurrentUser, lessonId: string, input: { stars: number; comment: string; platform: string }): Promise<{ ok: true } | Fail> {
  await migrate();
  const [l] = await query<{ teacher_profile_id: string; starts_at: Date; status: string }>(
    "SELECT teacher_profile_id, starts_at, status FROM lessons WHERE id = ? AND student_id = ?",
    [lessonId, user.id],
  );
  if (!l || l.status !== "booked") return no("no_lesson", "Cours introuvable.");
  if (nowMs() < new Date(l.starts_at).getTime()) return no("review_early", "Vous pourrez donner votre avis après le cours.");

  const stars = Math.round(input.stars);
  if (!(stars >= 1 && stars <= 5)) return no("stars", "Choisissez une note de 1 à 5 étoiles.");
  const clean = (s: string) => s.trim().slice(0, 2000);
  await execute(
    `INSERT INTO lesson_feedback (lesson_id, student_id, teacher_profile_id, stars, comment, platform) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE stars = VALUES(stars), comment = VALUES(comment), platform = VALUES(platform)`,
    [lessonId, user.id, l.teacher_profile_id, stars, clean(input.comment), clean(input.platform)],
  );
  pushTeam(`Nouvel avis : ${stars} sur 5`, "/admin/avis", { body: `De ${user.firstName} ${user.lastName}`, test: user.isTest });
  revalidatePath(`/cours/${lessonId}`);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function hasReview(lessonId: string) {
  const [r] = await query<{ n: number }>("SELECT COUNT(*) AS n FROM lesson_feedback WHERE lesson_id = ?", [lessonId]);
  return Number(r?.n ?? 0) > 0;
}
