import "server-only";
import { query } from "./db";
import { migrate } from "./migrate";

// Cours en direct : proposés par les enseignants (espace enseignant), validés par l'administration,
// gratuits et ouverts à tous les élèves du même public (hommes ou femmes). Vidéo de groupe Daily.

export const LIVE_DURATIONS = [30, 45, 60, 90] as const;
export const LIVE_OPEN_BEFORE_MIN = 10;

export type LiveStatus = "pending" | "approved" | "rejected" | "cancelled";

export type Live = {
  id: string;
  title: string;
  description: string;
  startsAt: Date;
  durationMin: number;
  audience: "homme" | "femme";
  status: LiveStatus;
  adminNote: string | null;
  dailyRoom: string | null;
  teacherProfileId: string;
  teacherUserId: string | null;
  teacherName: string;
  teacherSlug: string;
  teacherGradient: string;
  teacherPhoto: string | null;
  registered: number;
  iAmRegistered: boolean;
};

type Row = {
  id: string;
  title: string;
  description: string;
  starts_at: Date;
  duration_min: number;
  audience: "homme" | "femme";
  status: LiveStatus;
  admin_note: string | null;
  daily_room: string | null;
  teacher_profile_id: string;
  teacher_user_id: string | null;
  teacher_name: string;
  teacher_slug: string;
  teacher_gradient: string;
  teacher_photo: string | null;
  registered: number;
  mine: number;
};

const SELECT = (viewerId: string | null) => `
  SELECT c.id, c.title, c.description, c.starts_at, c.duration_min, c.audience, c.status, c.admin_note, c.daily_room,
         c.teacher_profile_id, t.user_id AS teacher_user_id, t.display_name AS teacher_name, t.slug AS teacher_slug,
         t.gradient AS teacher_gradient, t.photo AS teacher_photo,
         (SELECT COUNT(*) FROM live_registrations r WHERE r.live_id = c.id) AS registered,
         ${viewerId ? "(SELECT COUNT(*) FROM live_registrations r WHERE r.live_id = c.id AND r.user_id = ?)" : "0"} AS mine
    FROM live_courses c JOIN teacher_profiles t ON t.id = c.teacher_profile_id`;

const toLive = (r: Row): Live => ({
  id: r.id,
  title: r.title,
  description: r.description,
  startsAt: new Date(r.starts_at),
  durationMin: r.duration_min,
  audience: r.audience,
  status: r.status,
  adminNote: r.admin_note,
  dailyRoom: r.daily_room,
  teacherProfileId: r.teacher_profile_id,
  teacherUserId: r.teacher_user_id,
  teacherName: r.teacher_name,
  teacherSlug: r.teacher_slug,
  teacherGradient: r.teacher_gradient,
  teacherPhoto: r.teacher_photo,
  registered: Number(r.registered),
  iAmRegistered: Number(r.mine) > 0,
});

/** Programme public : cours validés à venir (ou en cours), filtrés selon le public du visiteur. */
export async function upcomingLives(viewer: { id: string; gender: "homme" | "femme" } | null, days = 14): Promise<Live[]> {
  if (!process.env.DATABASE_URL) return [];
  await migrate();
  const params: unknown[] = viewer ? [viewer.id] : [];
  let where = `c.status = 'approved' AND c.starts_at + INTERVAL c.duration_min MINUTE > UTC_TIMESTAMP()
               AND c.starts_at < UTC_TIMESTAMP() + INTERVAL ${days} DAY`;
  if (viewer) {
    where += " AND c.audience = ?";
    params.push(viewer.gender);
  }
  const rows = await query<Row>(`${SELECT(viewer?.id ?? null)} WHERE ${where} ORDER BY c.starts_at`, params);
  return rows.map(toLive);
}

export async function getLive(id: string, viewerId: string | null): Promise<Live | null> {
  if (!process.env.DATABASE_URL) return null;
  await migrate();
  const rows = await query<Row>(`${SELECT(viewerId)} WHERE c.id = ?`, viewerId ? [viewerId, id] : [id]);
  return rows[0] ? toLive(rows[0]) : null;
}

/** Cours en direct proposés par un enseignant (récents et à venir). */
export async function teacherLives(profileId: string): Promise<Live[]> {
  await migrate();
  const rows = await query<Row>(
    `${SELECT(null)} WHERE c.teacher_profile_id = ? AND c.starts_at > UTC_TIMESTAMP() - INTERVAL 7 DAY ORDER BY c.starts_at`,
    [profileId],
  );
  return rows.map(toLive);
}

/** Pour l'administration : propositions en attente et cours validés à venir. */
export async function adminLives(): Promise<{ pending: Live[]; upcoming: Live[] }> {
  await migrate();
  const pending = await query<Row>(`${SELECT(null)} WHERE c.status = 'pending' AND c.starts_at > UTC_TIMESTAMP() ORDER BY c.starts_at`);
  const upcoming = await query<Row>(
    `${SELECT(null)} WHERE c.status = 'approved' AND c.starts_at + INTERVAL c.duration_min MINUTE > UTC_TIMESTAMP() ORDER BY c.starts_at LIMIT 50`,
  );
  return { pending: pending.map(toLive), upcoming: upcoming.map(toLive) };
}
