const DAY = 24 * 3600_000;
const dayNumber = (d: Date) => Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / DAY);

export const hour = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

/** « maintenant », « ce soir 20:30 », « demain 18:00 », « jeudi 24 décembre 20:30 » (heure du téléphone). */
export function when(iso: string, now = new Date()) {
  const d = new Date(iso);
  if (d <= now) return "maintenant";
  const diff = dayNumber(d) - dayNumber(now);
  if (diff === 0) return `${d.getHours() >= 18 ? "ce soir" : "aujourd'hui"} ${hour(iso)}`;
  if (diff === 1) return `demain ${hour(iso)}`;
  return `${d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} ${hour(iso)}`;
}

/** Pour une liste : « 20:30 » aujourd'hui, « hier », sinon « 24 déc. » */
export function shortWhen(iso: string, now = new Date()) {
  const diff = dayNumber(now) - dayNumber(new Date(iso));
  return diff <= 0 ? hour(iso) : diff === 1 ? "hier" : new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export const isToday = (iso: string, now = new Date()) => dayNumber(new Date(iso)) <= dayNumber(now);
/** « 2026-12-24 » dans l'heure du téléphone. */
export const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const longDay = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const duration = (min: number) => (min === 60 ? "1 heure" : min === 90 ? "1 h 30" : `${min} min`);
