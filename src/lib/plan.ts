import { formatHours } from "./engagement";

// Formule d'un élève, réglée par l'équipe depuis l'administration (partagé navigateur / serveur).
//  - aucune : règle normale (il parraine et paie, ou il demande à être parrainé) ;
//  - free   : cours offerts, sans limite ;
//  - quota  : N cours offerts par semaine (du dimanche au samedi) ou par mois ;
//  - hours  : une réserve d'heures offertes, qui diminue à chaque cours ;
//  - paused : il ne peut plus réserver.

export type PlanKind = "free" | "quota" | "hours" | "paused";
export type PlanPeriod = "week" | "month";

export type Plan = {
  kind: PlanKind;
  count: number;
  period: PlanPeriod;
  /** Durée maximale d'un cours (minutes), ou null. */
  maxMin: number | null;
  /** Dernier jour où un cours peut avoir lieu (AAAA-MM-JJ), ou null. */
  until: string | null;
  /** Réserve d'heures, en minutes. */
  minutes: number;
};

export const PERIOD_LABEL: Record<PlanPeriod, string> = { week: "par semaine", month: "par mois" };

export const dayLabel = (key: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}T00:00:00Z`));

/** « 1 cours par semaine · 30 min maximum · jusqu'au 3 mars 2027 » */
export function planLabel(p: Plan) {
  const main =
    p.kind === "paused" ? "En pause" : p.kind === "free" ? "Cours offerts, sans limite" : p.kind === "hours" ? `${formatHours(p.minutes)} offertes` : `${p.count} cours ${PERIOD_LABEL[p.period]}`;
  if (p.kind === "paused") return main;
  return [main, p.maxMin ? `${p.maxMin === 60 ? "1 h" : `${p.maxMin} min`} maximum` : null, p.until ? `jusqu'au ${dayLabel(p.until)}` : null].filter(Boolean).join(" · ");
}
