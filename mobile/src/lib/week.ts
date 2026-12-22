/** Tranches de la journée, comme sur le site. */
export const BANDS = [
  { label: "Matin", from: 6, to: 12 },
  { label: "Après-midi", from: 12, to: 18 },
  { label: "Soir", from: 18, to: 24 },
  { label: "Nuit", from: 0, to: 6 },
];
export const NIGHT = BANDS[3];
export const WEEKDAYS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
export const hoursOfBand = (b: (typeof BANDS)[number]) => Array.from({ length: b.to - b.from }, (_, i) => b.from + i);
export const hh = (h: number) => `${h} h`;

// Dates « 2026-12-24 » : calculées à midi UTC, donc jamais décalées par le fuseau ou l'heure d'été
const noon = (key: string) => new Date(`${key}T12:00:00Z`);
export const addDays = (key: string, n: number) => new Date(noon(key).getTime() + n * 86_400_000).toISOString().slice(0, 10);
export const weekdayOf = (key: string) => noon(key).getUTCDay();
export const formatDay = (key: string, o: Intl.DateTimeFormatOptions) => noon(key).toLocaleDateString("fr-FR", { ...o, timeZone: "UTC" });

/** Heures de la semaine type pour un jour (0 = dimanche). */
export const weekHours = (week: string[], weekday: number) =>
  week.filter((c) => c.startsWith(`${weekday}-`)).map((c) => Number(c.split("-")[1])).sort((a, b) => a - b);
export const toggleHour = (list: number[], h: number) => (list.includes(h) ? list.filter((x) => x !== h) : [...list, h].sort((a, b) => a - b));
export type Agenda =
  | { profile: false }
  | {
      profile: true;
      place: string;
      today: string;
      week: string[];
      overrides: Record<string, number[]>;
      /** Cases « 2026-12-24-18 ». */
      booked: Record<string, string>;
      holy: Record<string, string>;
      lessons: { id: string; day: string; time: string; durationMin: number; subject: string | null; with: string }[];
    };
