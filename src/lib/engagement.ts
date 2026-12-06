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

/** Montant parrainé pour un nombre de minutes étudiées et un niveau. */
export const sponsorAmount = (minutes: number, level: number) => Math.round((minutes / 60) * HOUR_EUR * level * 100) / 100;

export const formatHours = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h && m ? `${h} h ${m}` : h ? `${h} h` : `${m} min`;
};

export const eur = (n: number) => new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

export type Engagement = "none" | "sponsor" | "waiting" | "sponsored";

/** Pourquoi un élève ne peut pas réserver (ou null s'il peut). */
export type BookingBlock = null | "choice_required" | "first_pending" | "waiting" | "no_hours";

export const BLOCK_MESSAGE: Record<Exclude<BookingBlock, null>, string> = {
  choice_required: "Votre premier cours a été offert grâce à nos donateurs. Pour continuer à réserver, choisissez votre engagement.",
  first_pending: "Votre premier cours est déjà réservé. Vous pourrez en réserver d'autres après l'avoir suivi.",
  waiting: "Votre demande de parrainage est en cours d'étude. Vous pourrez réserver dès que des heures vous seront attribuées.",
  no_hours: "Vous avez utilisé toutes les heures qui vous ont été attribuées. Contactez l'équipe pour en obtenir d'autres.",
};
