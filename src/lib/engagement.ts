// Modèle associatif e-team (partagé navigateur / serveur).
// Les cours sont financés par des donateurs. Après son premier cours, l'élève choisit :
//  - « Je parraine » : il finance chaque mois l'étude d'autres élèves, à hauteur de ce qu'il étudie × son niveau ;
//  - « Je me fais parrainer » : il passe en liste d'attente ; l'équipe lui accorde des heures d'étude.

/** Valeur d'une heure d'étude (une demi-heure = 13 €). */
export const HOUR_EUR = 26;

export const TIERS = [
  { level: 1, name: "Argent", desc: "Je parraine autant que j'étudie", tone: "from-slate-300 to-slate-500" },
  { level: 2, name: "Or", desc: "Je parraine 2 fois ce que j'étudie", tone: "from-amber-300 to-amber-500" },
  { level: 3, name: "Platine", desc: "Je parraine 3 fois ce que j'étudie", tone: "from-sky-300 to-indigo-500" },
  { level: 4, name: "Diamant", desc: "Je parraine 4 fois ce que j'étudie", tone: "from-cyan-300 to-blue-600" },
  { level: 5, name: "Diamant Prestige", desc: "Je parraine 5 fois ce que j'étudie", tone: "from-fuchsia-400 to-purple-700" },
] as const;

export const tierOf = (level: number | null | undefined) => TIERS.find((t) => t.level === level) ?? null;

/* ---------- Devises : chacun paie dans sa monnaie, sans conversion ---------- */

export type Currency = "eur" | "usd" | "ils";

export const CURRENCIES: { value: Currency; label: string; symbol: string }[] = [
  { value: "eur", label: "Euros", symbol: "€" },
  { value: "usd", label: "Dollars", symbol: "$" },
  { value: "ils", label: "Shekels", symbol: "₪" },
];

export const asCurrency = (v: unknown): Currency => (v === "usd" || v === "ils" ? v : "eur");

/** Valeur d'une heure d'étude dans chaque monnaie (prix fixes, arrondis). */
export const HOUR_RATE: Record<Currency, number> = { eur: HOUR_EUR, usd: 30, ils: 100 };

/** Équivalent approximatif en euros (uniquement pour additionner les cagnottes et les totaux). */
export const TO_EUR: Record<Currency, number> = { eur: 1, usd: 0.9, ils: 0.25 };

/** Dons proposés en heures d'étude offertes (½ h, 1 h, 2 h, 5 h, 10 h) : montant = heures × tarif horaire. */
export const DONATION_HOURS = [0.5, 1, 2, 5, 10];
export const donationPresets = (currency: Currency) => DONATION_HOURS.map((h) => h * HOUR_RATE[currency]);

/** Affiche un montant dans sa monnaie (ex. 52 €, $30, 100 ₪). */
export const money = (n: number, currency: Currency = "eur") =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: currency.toUpperCase(), maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

/** Montant parrainé pour un nombre de minutes étudiées, un niveau et une monnaie. */
export const sponsorAmount = (minutes: number, level: number, currency: Currency = "eur") =>
  Math.round((minutes / 60) * HOUR_RATE[currency] * level * 100) / 100;

export const formatHours = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h && m ? `${h} h ${m}` : h ? `${h} h` : `${m} min`;
};

export const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

export type Engagement = "none" | "sponsor" | "waiting" | "sponsored";

/** Pourquoi un élève ne peut pas réserver (ou null s'il peut). */
export type BookingBlock = null | "choice_required" | "first_pending" | "waiting" | "no_hours" | "card_required" | "payment_failed" | "paused" | "plan_ended" | "plan_duration" | "plan_week" | "plan_month";

export type BillingCycle = "lesson" | "week" | "month";

export const BILLING_CYCLES: { value: BillingCycle; label: string; desc: string }[] = [
  { value: "lesson", label: "Après chaque cours", desc: "Prélevé quelques heures après chaque cours" },
  { value: "week", label: "Chaque fin de semaine", desc: "Un prélèvement le dimanche pour la semaine écoulée" },
  { value: "month", label: "Chaque fin de mois", desc: "Un prélèvement le 1er du mois pour le mois écoulé" },
];

export const BLOCK_MESSAGE: Record<Exclude<BookingBlock, null>, string> = {
  choice_required: "Pour continuer à réserver, choisissez : parrainer un élève, ou vous faire parrainer.",
  first_pending: "Votre premier cours est déjà réservé. Vous pourrez en réserver d'autres après l'avoir suivi.",
  waiting: "Votre demande de parrainage est en cours d'étude. Vous pourrez réserver dès que des heures vous seront attribuées.",
  no_hours: "Vous avez utilisé toutes les heures qui vous ont été attribuées. Contactez l'équipe pour en obtenir d'autres.",
  paused: "Vos réservations sont en pause. Contactez l'équipe pour en savoir plus.",
  plan_ended: "Vos cours offerts vont jusqu'à une date déjà passée pour ce cours. Contactez l'équipe pour continuer.",
  plan_duration: "Votre formule prévoit des cours de 30 minutes. Choisissez 30 minutes.",
  plan_week: "Vous avez déjà tous vos cours offerts pour cette semaine-là. Choisissez une date dans une autre semaine.",
  plan_month: "Vous avez déjà tous vos cours offerts pour ce mois-là. Choisissez une date dans un autre mois.",
  card_required: "Pour continuer à réserver en tant que parrain, enregistrez votre carte bancaire (aucun débit immédiat).",
  payment_failed: "Votre dernier don de parrainage n'a pas pu être prélevé. Mettez à jour votre carte pour continuer à réserver.",
};
