import "server-only";
import type { CurrentUser } from "./auth";
import { nowMs } from "./clock";
import { dailyEnabled, inRoomNow, meetingToken, roomUrl, TEAM_NAME, TEAM_USER } from "./daily";
import { execute, query } from "./db";
import { CLOSES_AFTER, OPENS_BEFORE } from "./classroom";
import { getLive } from "./live";
import { lessonsWhere } from "./lessons";
import { logAdmin } from "./plan";

// Sécurité : l'équipe peut assister à un cours vidéo. Elle n'est jamais cachée :
// elle apparaît sous le nom « Équipe e-team », et chacun l'a accepté avant sa première vidéo.

/** La personne a-t-elle accepté la présence possible de l'équipe ? `accept` : elle vient de cocher la case. */
export async function videoTerms(userId: string, accept = false) {
  if (accept) await execute("UPDATE users SET video_terms_at = COALESCE(video_terms_at, UTC_TIMESTAMP()) WHERE id = ?", [userId]);
  const [u] = await query<{ ok: number }>("SELECT video_terms_at IS NOT NULL AS ok FROM users WHERE id = ?", [userId]);
  return !!u?.ok;
}

export type Watch = { kind: "cours" | "direct"; id: string; title: string; people: string; child: boolean; startsAt: Date; durationMin: number; mode: "video" | "whatsapp" | "phone" | null; present: string[]; canWatch: boolean };

/** Cours en ce moment (de 10 minutes avant à 30 minutes après), ceux des enfants d'abord. */
export async function lessonsNow(): Promise<Watch[]> {
  const min = (ms: number) => Math.round(ms / 60_000);
  const [lessons, lives, rooms] = await Promise.all([
    lessonsWhere(`l.status = 'booked' AND l.starts_at <= UTC_TIMESTAMP() + INTERVAL ${min(OPENS_BEFORE)} MINUTE AND l.starts_at + INTERVAL l.duration_min MINUTE >= UTC_TIMESTAMP() - INTERVAL ${min(CLOSES_AFTER)} MINUTE`, [], "(l.child_id IS NULL), l.starts_at"),
    query<{ id: string; title: string; starts_at: Date; duration_min: number; daily_room: string | null; teacher: string; audience: string }>(
      `SELECT c.id, c.title, c.starts_at, c.duration_min, c.daily_room, t.display_name AS teacher, c.audience FROM live_courses c JOIN teacher_profiles t ON t.id = c.teacher_profile_id
        WHERE c.status = 'approved' AND c.starts_at <= UTC_TIMESTAMP() + INTERVAL 10 MINUTE AND c.starts_at + INTERVAL c.duration_min MINUTE >= UTC_TIMESTAMP() - INTERVAL 30 MINUTE ORDER BY c.starts_at`,
    ),
    inRoomNow(),
  ]);
  const names = new Map((lessons.length ? await query<{ id: string; daily_room: string | null }>("SELECT id, daily_room FROM lessons WHERE id IN (?)", [lessons.map((l) => l.id)]) : []).map((r) => [r.id, r.daily_room]));
  const here = (room: string | null | undefined) => (room ? (rooms[room] ?? []) : []);
  return [
    ...lessons.map((l): Watch => {
      const room = names.get(l.id);
      return {
        kind: "cours",
        id: l.id,
        title: l.childName ? `${l.childName} (enfant de ${l.studentName})` : l.studentName,
        people: `avec ${l.teacherName}`,
        child: !!l.childId,
        startsAt: l.startsAt,
        durationMin: l.durationMin,
        mode: l.mode,
        present: here(room),
        canWatch: !!room && dailyEnabled(),
      };
    }),
    ...lives.map((c): Watch => ({ kind: "direct", id: c.id, title: c.title, people: `${c.teacher} · ${c.audience === "homme" ? "hommes" : "femmes"}`, child: false, startsAt: new Date(c.starts_at), durationMin: c.duration_min, mode: "video", present: here(c.daily_room), canWatch: !!c.daily_room && dailyEnabled() })),
  ];
}

/** L'équipe entre dans la salle, caméra et micro coupés, sous le nom « Équipe e-team ». Null si la salle n'est pas ouverte. */
export async function watchRoom(admin: CurrentUser, kind: string, id: string): Promise<{ url: string; token: string; title: string } | null> {
  if (admin.role !== "admin" || !dailyEnabled()) return null;
  let room: string | null = null;
  let title = "";
  let end = 0;
  let studentId: string | null = null;
  if (kind === "direct") {
    const l = await getLive(id, null);
    if (!l || l.status !== "approved") return null;
    [room, title, end] = [l.dailyRoom, `${l.title} · ${l.teacherName}`, l.startsAt.getTime() + l.durationMin * 60_000 + CLOSES_AFTER];
  } else {
    const [l] = await lessonsWhere("l.id = ? AND l.status = 'booked'", [id], "l.starts_at", 1);
    const [r] = await query<{ daily_room: string | null }>("SELECT daily_room FROM lessons WHERE id = ?", [id]);
    if (!l) return null;
    [room, title, end, studentId] = [r?.daily_room ?? null, `${l.childName ?? l.studentName} avec ${l.teacherName}`, l.startsAt.getTime() + l.durationMin * 60_000 + CLOSES_AFTER, l.studentId];
  }
  if (!room || nowMs() > end) return null;
  const [token, url] = await Promise.all([meetingToken(room, TEAM_NAME, true, new Date(end), { userId: TEAM_USER, quiet: true }), roomUrl(room)]);
  await logAdmin(admin.id, studentId, `L'équipe a suivi un cours en direct : ${title}`);
  return { url, token, title };
}
