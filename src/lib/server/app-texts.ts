import "server-only";
import type { BookingBlock } from "@/lib/engagement";
import type { BookingCode } from "./booking";

// Messages de réservation pour l'application, qui tutoie (le site vouvoie).

type Block = Exclude<BookingBlock, null>;

const BLOCKS: Record<Block, string> = {
  choice_required: "Ton premier cours a été offert grâce à nos donateurs. Pour continuer, choisis ton engagement sur e-team.fr.",
  first_pending: "Ton premier cours est déjà réservé. Tu pourras en réserver d'autres après l'avoir suivi.",
  waiting: "Ta demande de parrainage est en cours d'étude. Tu pourras réserver dès que des heures te seront attribuées.",
  no_hours: "Tu as utilisé toutes tes heures d'étude. Contacte l'équipe pour en obtenir d'autres.",
  card_required: "Ton engagement de parrain n'est pas terminé. Tu peux le compléter sur e-team.fr.",
  payment_failed: "Ton dernier don de parrainage n'est pas passé. Tu peux le vérifier sur e-team.fr.",
};

const ON_SITE: Block[] = ["choice_required", "card_required", "payment_failed"];

/** Message, et page du site à ouvrir quand la suite se passe là-bas. */
export const blockText = (b: Block) => ({ message: BLOCKS[b], path: ON_SITE.includes(b) ? "/mon-engagement" : b === "no_hours" ? "/contact" : null });

const BOOKING: Record<Exclude<BookingCode, Block>, string> = {
  no_start: "Choisis une heure.",
  closed: "Cet enseignant ne prend pas de réservation pour le moment.",
  self: "Tu ne peux pas réserver un cours avec toi-même.",
  denied: "Tu ne peux pas réserver avec cet enseignant.",
  no_child: "Enfant introuvable.",
  child_refused: "Cet enseignant ne prend pas de cours pour cet enfant.",
  kids_only: "Ce cours est réservé aux enfants : choisis pour quel enfant tu réserves.",
  taken: "Cette heure vient d'être prise. Choisis-en une autre.",
};

export const bookingText = (code: BookingCode) => (code in BLOCKS ? BLOCKS[code as Block] : BOOKING[code as Exclude<BookingCode, Block>]);

// Autres messages que le site écrit avec « vous » ; ceux qui ne sont pas ici se lisent bien dans les deux cas.
const TU: Record<string, string> = {
  empty: "Écris un message.",
  denied: "Tu ne peux pas écrire à cet enseignant.",
  blocked: "Tu ne peux plus écrire dans cette conversation.",
  reason: "Choisis une raison.",
  many_reports: "Tu as déjà envoyé plusieurs signalements aujourd'hui. L'équipe les examine.",
  already: "Tu as déjà une demande en attente.",
  not_approved: "Ton profil n'est pas encore validé.",
  outcome: "Indique comment s'est passé le cours.",
  minutes: "Indique la durée réelle du cours, en minutes.",
  review_early: "Tu pourras donner ton avis après le cours.",
  no_profile: "Remplis d'abord ton profil enseignant sur e-team.fr.",
  unreadable: "Ces changements n'ont pas pu être lus. Réessaie.",
  delete_failed: "La suppression n'a pas pu se faire et ton compte existe toujours. Réessaie, ou écris-nous à contact@e-team.fr : nous le ferons pour toi.",
  stars: "Choisis une note de 1 à 5 étoiles.",
};

export const failText = (f: { code: string; error: string }) => (f.code in BLOCKS ? BLOCKS[f.code as Block] : (TU[f.code] ?? f.error));
