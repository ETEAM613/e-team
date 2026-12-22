import "server-only";
import type { Teacher } from "@/lib/data";
import { subjectLabels } from "@/lib/subjects";
import type { LessonItem } from "./lessons";
import type { Live } from "./live";

// Résumés envoyés à l'application mobile pour ses listes.

const EXCERPT = 140;

export const teacherCard = (t: Teacher) => ({
  slug: t.id,
  name: t.name,
  hasPhoto: !!t.photo,
  verified: t.verified,
  sos: t.availableNow,
  subjects: subjectLabels(t.subjects),
  languages: t.languages,
  excerpt: t.bio.length > EXCERPT ? `${t.bio.slice(0, EXCERPT).replace(/[\s,;:.]+\S*$/, "")}…` : t.bio,
});

export const lessonCard = (l: LessonItem, asTeacher: boolean) => ({
  id: l.id,
  startsAt: l.startsAt.toISOString(),
  durationMin: l.durationMin,
  subject: l.subject,
  with: asTeacher ? (l.childName ? `${l.childName} (${l.studentName})` : l.studentName) : l.teacherName,
  teacherSlug: asTeacher ? null : l.teacherSlug,
  childName: l.childName,
});

export const liveCard = (l: Live) => ({
  id: l.id,
  title: l.title,
  teacherName: l.teacherName,
  startsAt: l.startsAt.toISOString(),
  durationMin: l.durationMin,
  registered: l.iAmRegistered,
});
