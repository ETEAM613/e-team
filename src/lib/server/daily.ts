import "server-only";

// Vidéo des cours via Daily (https://www.daily.co).
// Variable d'environnement : DAILY_API_KEY. Sans clé, la vidéo e-team n'est pas proposée.

const API = "https://api.daily.co/v1";

export const dailyEnabled = () => !!process.env.DAILY_API_KEY;

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.DAILY_API_KEY}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Daily ${path} : ${res.status} ${await res.text()}`);
  return res.json() as Promise<T>;
}

/** Salle privée d'un cours : ouverte 15 min avant, fermée 30 min après la fin prévue. Cours en direct : salle de groupe. */
export async function ensureRoom(
  lessonId: string,
  startsAt: Date,
  durationMin: number,
  opts: { prefix?: string; maxParticipants?: number } = {},
): Promise<{ name: string; url: string }> {
  const name = `${opts.prefix ?? "eteam"}-${lessonId.replace(/-/g, "").slice(0, 20)}`;
  const nbf = Math.floor(startsAt.getTime() / 1000) - 15 * 60;
  const exp = Math.floor(startsAt.getTime() / 1000) + (durationMin + 30) * 60;
  try {
    return await call<{ name: string; url: string }>(`/rooms/${name}`);
  } catch {
    return call<{ name: string; url: string }>("/rooms", {
      method: "POST",
      body: JSON.stringify({
        name,
        privacy: "private",
        properties: { nbf, exp, eject_at_room_exp: true, enable_chat: true, enable_screenshare: true, lang: "fr", max_participants: opts.maxParticipants ?? 6 },
      }),
    });
  }
}

export const roomUrl = async (name: string) => (await call<{ url: string }>(`/rooms/${name}`)).url;

/** L'équipe qui regarde un cours : elle voit et entend, n'apparaît pas dans la salle et ne peut rien envoyer. */
export const TEAM_NAME = "Équipe e-team";
export const TEAM_USER = "equipe-e-team";
const WATCH = {
  user_id: TEAM_USER,
  enable_prejoin_ui: false,
  start_video_off: true,
  start_audio_off: true,
  permissions: { hasPresence: false, canSend: false, canReceive: { base: true }, canAdmin: false },
};

/** Jeton d'accès nominatif à la salle (le Rav est « propriétaire »). */
export async function meetingToken(roomName: string, userName: string, isOwner: boolean, expiresAt: Date, opts: { watch?: boolean } = {}) {
  const { token } = await call<{ token: string }>("/meeting-tokens", {
    method: "POST",
    body: JSON.stringify({
      properties: { room_name: roomName, user_name: userName, is_owner: isOwner, exp: Math.floor(expiresAt.getTime() / 1000), ...(opts.watch ? WATCH : {}) },
    }),
  });
  return token;
}


/** Qui est dans chaque salle en ce moment (vide si Daily ne répond pas). */
export async function inRoomNow(): Promise<Record<string, string[]>> {
  if (!dailyEnabled()) return {};
  try {
    const rooms = await call<Record<string, { userId?: string | null; userName?: string }[]>>("/presence");
    return Object.fromEntries(Object.entries(rooms).map(([room, people]) => [room, people.filter((p) => p.userId !== TEAM_USER).map((p) => p.userName ?? "Quelqu'un")]));
  } catch (err) {
    console.error("[e-team] présence Daily :", err);
    return {};
  }
}

/** Durée réelle (minutes) pendant laquelle au moins 2 personnes étaient ensemble dans la salle. */
export async function videoMinutes(roomName: string): Promise<number | null> {
  const { data } = await call<{ data: { participants: { user_id?: string | null; join_time: number; duration: number }[] }[] }>(
    `/meetings?room=${encodeURIComponent(roomName)}&limit=20`,
  );
  if (!data?.length) return null;
  // On mesure le chevauchement des présences (élève et Rav ensemble)
  const events: [number, number][] = [];
  // L'équipe qui assiste au cours ne compte pas
  for (const m of data) for (const p of m.participants ?? []) if (p.user_id !== TEAM_USER) events.push([p.join_time, +1], [p.join_time + p.duration, -1]);
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let count = 0;
  let together = 0;
  let since = 0;
  for (const [t, d] of events) {
    if (count >= 2) together += t - since;
    count += d;
    since = t;
  }
  return Math.round(together / 60);
}
