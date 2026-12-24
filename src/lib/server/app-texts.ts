import "server-only";
import type { BookingBlock } from "@/lib/engagement";
import type { BookingCode } from "./booking";

// Messages de réservation pour l'application, qui tutoie (le site vouvoie).

type Block = Exclude<BookingBlock, null>;

const BLOCKS: Record<Block, string> = {
  choice_required: "Pour continuer, choisis : parrainer un élève, ou te faire parrainer.",
  first_pending: "Ton premier cours est déjà réservé. Tu pourras en réserver d'autres après l'avoir suivi.",
  waiting: "Ta demande de parrainage est en cours d'étude. Tu pourras réserver dès que des heures te seront attribuées.",
  paused: "Tes réservations sont en pause. Contacte l'équipe pour en savoir plus.",
  plan_ended: "Tes cours offerts vont jusqu'à une date déjà passée pour ce cours. Contacte l'équipe pour continuer.",
  plan_duration: "Ta formule prévoit des cours de 30 minutes. Choisis 30 minutes.",
  plan_week: "Tu as déjà tous tes cours offerts pour cette semaine-là. Choisis une date dans une autre semaine.",
  plan_month: "Tu as déjà tous tes cours offerts pour ce mois-là. Choisis une date dans un autre mois.",
  no_hours: "Tu as utilisé toutes tes heures d'étude. Contacte l'équipe pour en obtenir d'autres.",
  card_required: "Ton engagement de parrain n'est pas terminé : il manque ta carte bancaire. Rien n'est débité maintenant.",
  payment_failed: "Ton dernier don de parrainage n'est pas passé. Tu peux le vérifier ici.",
};

const NEXT_PAGE: Block[] = ["choice_required", "card_required", "payment_failed"];

/** Message, et page où continuer (adresse du site, que l'application traduit en écran). */
export const blockText = (b: Block) => ({ message: BLOCKS[b], path: NEXT_PAGE.includes(b) ? "/mon-engagement" : ["no_hours", "paused", "plan_ended"].includes(b) ? "/contact" : null });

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
  b_subject: "Choisis une matière.",
  b_level: "Choisis ton niveau.",
  b_moments: "Choisis au moins un moment.",
  b_text: "Explique ce que tu cherches en quelques mots (20 caractères minimum).",
  b_contact: "N'écris pas de numéro, d'e-mail ni de lien ici : tu les donneras en privé, dans la messagerie.",
  b_removed: "L'équipe a retiré ta demande. Écris-nous pour en savoir plus.",
  b_many: "Tu as déjà écrit à beaucoup de personnes aujourd'hui. Réessaie demain.",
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
  no_profile: "Remplis d'abord ton profil enseignant.",
  unreadable: "Ces changements n'ont pas pu être lus. Réessaie.",
  delete_failed: "La suppression n'a pas pu se faire et ton compte existe toujours. Réessaie, ou écris-nous à contact@e-team.fr : nous le ferons pour toi.",
  contact_name: "Indique ton nom.",
  contact_email: "Indique une adresse e-mail valide.",
  contact_message: "Écris ton message (10 caractères minimum).",
  tier: "Choisis ton niveau de parrainage.",
  cycle: "Choisis quand tu veux être prélevé.",
  card_page: "Ton niveau est enregistré, mais la page de carte bancaire n'a pas pu s'ouvrir. Réessaie avec « Enregistrer ma carte ».",
  situation: "Indique ta situation.",
  situation_phone: "Indique ton numéro de téléphone : l'équipe t'appelle pour ta demande.",
  situation_text: "Explique ta situation en quelques mots (20 caractères minimum).",
  gift_name: "Indique ton nom.",
  gift_email: "Indique une adresse e-mail valide pour recevoir ton reçu.",
  gift_soon: "Les dons en ligne ouvrent dans quelques jours. Merci de ta patience !",
  gift_page: "Le paiement n'a pas pu s'ouvrir. Réessaie dans un instant.",
  tax_company_name: "Indique le nom de l'entreprise (raison sociale).",
  tax_legal_form: "Choisis la forme de l'entreprise (SARL, SAS…).",
  tax_siren: "Indique le numéro SIREN de l'entreprise (9 chiffres).",
  tax_first_name: "Indique ton prénom (il figurera sur le reçu fiscal).",
  tax_last_name: "Indique ton nom (il figurera sur le reçu fiscal).",
  tax_address: "Indique ton adresse (obligatoire sur le reçu fiscal).",
  tax_postal_code: "Indique ton code postal.",
  tax_city: "Indique ta ville.",
  t_name: "Indique ton prénom et ton nom.",
  t_photo: "Ajoute ta photo : elle est obligatoire.",
  t_bio: "Ta présentation est trop courte (150 caractères minimum, environ 3 lignes).",
  t_subjects: "Choisis au moins une matière.",
  t_languages: "Choisis au moins une langue.",
  t_levels: "Choisis au moins un niveau.",
  t_callModes: "Choisis au moins un moyen de faire cours (vidéo, WhatsApp ou téléphone).",
  t_phone: "Indique ton numéro au format international, par exemple +33612345678 ou +972501234567.",
  l_title: "Donne un titre à ton cours.",
  l_description: "Décris ton cours en quelques mots (20 caractères minimum).",
  l_date: "Choisis la date du cours.",
  l_time: "Choisis l'heure du cours.",
  l_duration: "Choisis la durée du cours.",
  l_soon: "Propose ton cours au moins 2 heures à l'avance, pour laisser le temps de le valider.",
  l_far: "Tu peux proposer un cours jusqu'à 30 jours à l'avance.",
  stars: "Choisis une note de 1 à 5 étoiles.",
};

export const failText = (f: { code: string; error: string }) => (f.code in BLOCKS ? BLOCKS[f.code as Block] : (TU[f.code] ?? f.error));
