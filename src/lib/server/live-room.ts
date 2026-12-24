import "server-only";
import type { CurrentUser } from "./auth";
import type { Fail } from "./fail";
import { nowMs } from "./clock";
import { dailyEnabled, ensureRoom, meetingToken } from "./daily";
import { execute } from "./db";
import { getLive, LIVE_OPEN_BEFORE_MIN, type Live } from "./live";
import { notify, siteUrl } from "./mail";
import { videoTerms } from "./watch";
import { pushTeam } from "./push-team";

// Suivre un cours en direct (collectif) : mêmes règles pour le site et pour l'application mobile.

const CLOSES_AFTER = 30 * 60_000;
const NOT_FOUND: Fail = { code: "not_found", error: "Ce cours en direct n'est pas disponible." };

const fmt = (d: Date, tz: string) =>
  new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: tz }).format(d);

/** Séparation hommes / femmes : un cours n'est visible que par son public (et par l'enseignant et l'administration). */
export function liveFor(live: Live, user: CurrentUser | null) {
  const isTeacher = !!user && live.teacherUserId === user.id;
  const staff = isTeacher || user?.role === "admin";
  const end = live.startsAt.getTime() + live.durationMin * 60_000 + CLOSES_AFTER;
  const now = nowMs();
  return {
    isTeacher,
    visible: staff || (live.status === "approved" && (!user || live.audience === user.gender)),
    canJoin: staff || live.iAmRegistered,
    open: live.status === "approved" && now >= live.startsAt.getTime() - LIVE_OPEN_BEFORE_MIN * 60_000 && now <= end,
    finished: now > end,
    end,
  };
}

/** S'inscrire (gratuit) : la personne reçoit le lien par e-mail. */
export async function joinLive(user: CurrentUser, id: string): Promise<{ ok: true } | Fail> {
  const live = await getLive(id, user.id);
  if (!live || live.status !== "approved" || live.audience !== user.gender || user.isTest) return NOT_FOUND;
  if (liveFor(live, user).finished) return { code: "finished", error: "Ce cours est terminé." };
  if (live.iAmRegistered) return { ok: true };
  await execute("INSERT IGNORE INTO live_registrations (live_id, user_id) VALUES (?, ?)", [id, user.id]);
  pushTeam("Inscription à un cours en direct", "/admin/direct", { body: `${user.firstName} ${user.lastName} : ${live.title}` });
  await notify(
    user.email,
    `Inscription confirmée : ${live.title}`,
    `Bonjour ${user.firstName},\n\nVous êtes inscrit(e) au cours en direct « ${live.title} » avec ${live.teacherName}.\n${fmt(live.startsAt, user.timezone)}\n\nLe jour J, rejoignez le cours ici (ouverture 10 minutes avant) :\n${siteUrl()}/direct/${live.id}\n\nL'équipe e-team`,
  );
  return { ok: true };
}

export const leaveLive = (user: CurrentUser, id: string) => execute("DELETE FROM live_registrations WHERE live_id = ? AND user_id = ?", [id, user.id]);

/** Salle vidéo du cours, null s'il n'est pas ouvert à cette personne maintenant, « terms » si la case n'est pas encore cochée. */
export async function enterLive(user: CurrentUser, live: Live): Promise<{ url: string; token: string } | "terms" | null> {
  const { isTeacher, visible, canJoin, open, end } = liveFor(live, user);
  if (!visible || !canJoin || !open || !dailyEnabled()) return null;
  // L'administration regarde un cours depuis « Cours en ce moment », sans y apparaître
  if (!isTeacher && !live.iAmRegistered) return null;
  if (!(await videoTerms(user.id))) return "terms";
  const r = await ensureRoom(live.id, live.startsAt, live.durationMin, { prefix: "eteam-live", maxParticipants: 200 });
  if (!live.dailyRoom) await execute("UPDATE live_courses SET daily_room = ? WHERE id = ?", [r.name, live.id]);
  return { url: r.url, token: await meetingToken(r.name, `${user.firstName} ${user.lastName}`, isTeacher, new Date(end)) };
}
