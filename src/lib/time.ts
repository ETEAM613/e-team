// Outils de fuseaux horaires, sans bibliothèque (utilisés côté serveur et navigateur).
// Les cours sont toujours enregistrés en UTC ; chacun les voit dans son propre fuseau.

export const TIMEZONES = [
  { value: "Europe/Paris", label: "France (Paris)" },
  { value: "Asia/Jerusalem", label: "Israël (Jérusalem)" },
  { value: "Europe/Brussels", label: "Belgique (Bruxelles)" },
  { value: "Europe/Zurich", label: "Suisse (Genève)" },
  { value: "America/Montreal", label: "Canada (Montréal)" },
  { value: "Europe/London", label: "Royaume-Uni (Londres)" },
  { value: "America/New_York", label: "États-Unis (New York)" },
] as const;

export const isTimezone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

/** Tranches de la journée affichées dans les agendas. */
export const BANDS = [
  { key: "matin", label: "Matin", from: 6, to: 12 },
  { key: "apres-midi", label: "Après-midi", from: 12, to: 18 },
  { key: "soir", label: "Soir", from: 18, to: 24 },
  { key: "nuit", label: "Nuit", from: 0, to: 6 },
] as const;

export const bandOf = (hour: number) => BANDS.find((b) => hour >= b.from && hour < b.to)!;

/** Composantes de date/heure d'un instant dans un fuseau donné. weekday : 0 = dimanche. */
export function zonedParts(date: Date, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
    weekday: weekdays.indexOf(get("weekday")),
  };
}

/** Instant UTC correspondant à une heure « murale » dans un fuseau (gère l'heure d'été). */
export function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, tz: string): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const p = zonedParts(new Date(guess), tz);
    const seen = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    guess += wall - seen;
  }
  return new Date(guess);
}

/* ---------- Dates « murales » au format AAAA-MM-JJ (dans le fuseau de l'enseignant) ---------- */

export const dateKey = (p: { year: number; month: number; day: number }) =>
  `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;

const keyToUtc = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};

/** Jour de la semaine d'une date (0 = dimanche). */
export const weekdayOfKey = (key: string) => new Date(keyToUtc(key)).getUTCDay();

/** Ajoute des jours à une date AAAA-MM-JJ. */
export const addDaysKey = (key: string, days: number) => {
  const d = new Date(keyToUtc(key) + days * 86400000);
  return dateKey({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() });
};

/* ---------- Lieu de vie (pour les horaires de Chabbat et des fêtes) ---------- */

type Place = { tz: string; city: string; cc: string; lat: number; lon: number; il: boolean };

const PLACES: Record<string, Place> = {
  "Europe/Paris": { tz: "Europe/Paris", city: "Paris", cc: "FR", lat: 48.8566, lon: 2.3522, il: false },
  "Asia/Jerusalem": { tz: "Asia/Jerusalem", city: "Jerusalem", cc: "IL", lat: 31.778, lon: 35.2354, il: true },
  "Europe/Brussels": { tz: "Europe/Brussels", city: "Brussels", cc: "BE", lat: 50.8503, lon: 4.3517, il: false },
  "Europe/Zurich": { tz: "Europe/Zurich", city: "Geneva", cc: "CH", lat: 46.2044, lon: 6.1432, il: false },
  "America/Montreal": { tz: "America/Toronto", city: "Montreal", cc: "CA", lat: 45.5017, lon: -73.5673, il: false },
  "Europe/London": { tz: "Europe/London", city: "London", cc: "GB", lat: 51.5072, lon: -0.1276, il: false },
  "America/New_York": { tz: "America/New_York", city: "New York", cc: "US", lat: 40.7128, lon: -74.006, il: false },
};

/** Ramène n'importe quel fuseau de navigateur à l'un des lieux gérés (Paris par défaut). */
export function normalizeTz(tz: string | null | undefined): string {
  if (!tz) return "Europe/Paris";
  if (PLACES[tz]) return tz;
  if (tz === "America/Toronto") return "America/Montreal";
  if (tz.startsWith("America/")) return "America/New_York";
  if (tz === "Asia/Tel_Aviv") return "Asia/Jerusalem";
  return "Europe/Paris";
}

export const placeOf = (tz: string): Place => PLACES[normalizeTz(tz)];
