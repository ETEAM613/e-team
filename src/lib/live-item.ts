import type { Live } from "@/lib/server/live";

/** Cours en direct, version envoyée au navigateur (dates en texte). */
export type LiveItem = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  durationMin: number;
  teacherName: string;
  teacherGradient: string;
  teacherPhoto: string | null;
  registered: number;
  iAmRegistered: boolean;
};

export const toLiveItem = (l: Live): LiveItem => ({
  id: l.id,
  title: l.title,
  description: l.description,
  startsAt: l.startsAt.toISOString(),
  durationMin: l.durationMin,
  teacherName: l.teacherName,
  teacherGradient: l.teacherGradient,
  teacherPhoto: l.teacherPhoto,
  registered: l.registered,
  iAmRegistered: l.iAmRegistered,
});
