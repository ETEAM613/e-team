import "server-only";
import { CandleLightingEvent, HavdalahEvent, HebrewCalendar, Location } from "@hebcal/core";
import { placeOf } from "@/lib/time";

// Chabbat et fêtes (Yom Tov), calculés automatiquement avec Hebcal pour la ville de chaque personne :
// de l'allumage des bougies à la Havdala (sortie des étoiles). En Israël, les fêtes durent 1 jour ;
// ailleurs, 2 jours. Aucun cours ne peut être réservé pendant ces périodes.

export type HolyWindow = { start: number; end: number; label: string };

const cache = new Map<string, { at: number; windows: HolyWindow[] }>();

/** Périodes de Chabbat / fête pour un fuseau (ville) donné, entre deux dates. */
export function holyWindows(tz: string, from: Date, to: Date): HolyWindow[] {
  const key = `${tz}|${from.toISOString().slice(0, 10)}|${to.toISOString().slice(0, 10)}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 6 * 3600 * 1000) return hit.windows;

  const p = placeOf(tz);
  const location = new Location(p.lat, p.lon, p.il, p.tz, p.city, p.cc);
  const start = new Date(from.getTime() - 3 * 86400000);
  const end = new Date(to.getTime() + 3 * 86400000);
  const events = HebrewCalendar.calendar({
    start,
    end,
    location,
    il: p.il,
    candlelighting: true,
    noHolidays: false,
  })
    .filter((e) => e instanceof CandleLightingEvent || e instanceof HavdalahEvent)
    .map((e) => ({ candle: e instanceof CandleLightingEvent, time: (e as CandleLightingEvent).eventTime.getTime(), date: (e as CandleLightingEvent).eventTime }))
    .sort((a, b) => a.time - b.time);

  const windows: HolyWindow[] = [];
  let open: { start: number; friday: boolean } | null = null;
  for (const e of events) {
    if (e.candle) {
      // Deuxième jour de fête ou fête qui enchaîne sur Chabbat : la période continue
      if (!open) open = { start: e.time, friday: new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: p.tz }).format(e.date) === "Fri" };
    } else {
      windows.push({ start: open?.start ?? start.getTime(), end: e.time, label: open?.friday ? "Chabbat" : "Fête" });
      open = null;
    }
  }
  if (open) windows.push({ start: open.start, end: open.start + 26 * 3600 * 1000, label: open.friday ? "Chabbat" : "Fête" });

  cache.set(key, { at: Date.now(), windows });
  return windows;
}
