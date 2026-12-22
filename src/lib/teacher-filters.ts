import type { Teacher } from "./data";
import { CATALOG, matchesFilter, subjectIds, getSubject, type SubjectFilter } from "./subjects";

// Filtres de la page « Trouver un enseignant », communs au site et à l'application mobile.

export const LEVELS = ["Débutant", "Intermédiaire", "Avancé"];

export const DAYS = [
  { value: "0", label: "Dimanche" },
  { value: "1", label: "Lundi" },
  { value: "2", label: "Mardi" },
  { value: "3", label: "Mercredi" },
  { value: "4", label: "Jeudi" },
  { value: "5", label: "Vendredi" },
  { value: "6", label: "Samedi soir" },
];

export type TeacherFilters = {
  subject: SubjectFilter | null;
  level: string;
  language: string;
  days: string[];
  moments: string[];
  /** Seulement ceux qui répondent aux SOS. */
  sos: boolean;
};

/**
 * L'enseignant est-il ouvert sur au moins un des créneaux choisis ?
 * Plusieurs jours et plusieurs moments (matin, après-midi, soir) peuvent être cochés :
 * il suffit qu'un des jours cochés tombe sur un des moments cochés.
 */
function openOn(t: Teacher, days: string[], moments: string[]) {
  if (!days.length && !moments.length) return true;
  // Profil sans calendrier : on se fie aux moments déclarés
  if (!t.openSlots) return !moments.length || moments.some((m) => t.available.includes(m as never));
  return t.openSlots.some((k) => {
    const i = k.indexOf("-");
    const d = k.slice(0, i), m = k.slice(i + 1);
    return (!days.length || days.includes(d)) && (!moments.length || moments.includes(m));
  });
}

export const filterTeachers = (teachers: Teacher[], f: TeacherFilters) =>
  teachers.filter(
    (t) =>
      matchesFilter(t.subjects, f.subject) &&
      (!f.level || t.levels.includes(f.level)) &&
      openOn(t, f.days, f.moments) &&
      (!f.language || t.languages.includes(f.language)) &&
      (!f.sos || t.availableNow),
  );

/** Les plus disponibles d'abord. */
export const byAvailability = (a: Teacher, b: Teacher) => (b.openSlots?.length ?? 0) - (a.openSlots?.length ?? 0);

const plain = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’‘]/g, "")
    .toLowerCase()
    .trim();

/** Recherche écrite : nom de l'enseignant, matière, traité ou thème (sans tenir compte des accents). */
export function matchesText(t: Teacher, text: string): boolean {
  const q = plain(text);
  if (!q) return true;
  if (plain(t.name).includes(q)) return true;
  return subjectIds(t.subjects).some((id) => {
    const s = getSubject(id)!;
    if (plain(s.label).includes(q)) return true;
    return (s.dims ?? []).some((d) =>
      d.options.some(
        (o) =>
          (plain(o.label).includes(q) && matchesFilter(t.subjects, { subject: id, sel: { [d.id]: o.id } })) ||
          !!o.sub?.options.some((x) => plain(x.label).includes(q) && matchesFilter(t.subjects, { subject: id, sel: { [d.id]: o.id, [o.sub!.id]: x.id } })),
      ),
    );
  });
}

export const catalogsFor = (gender: "homme" | "femme") => [CATALOG[gender], CATALOG.enfant];
