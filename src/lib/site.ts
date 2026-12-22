/** Réglages publics du site. */

/** Numéro WhatsApp de l'équipe (format international sans « + » ni espaces, ex. 33612345678). Vide = bouton masqué. */
export const WHATSAPP_NUMBER = "972507482863";

export const whatsappLink = (text = "Bonjour e-team, ") =>
  WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}` : null;

export const CONTACT_SUBJECTS = ["Question générale", "Choisir un enseignant", "Parrainage", "Devenir enseignant", "Signaler un problème"];

/** Raisons proposées pour signaler une personne dans la messagerie. */
export const REPORT_REASONS = ["Propos déplacés ou insultes", "Manque de pudeur (tsniout)", "Harcèlement", "Danger pour un enfant", "Arnaque ou demande d'argent", "Autre"];
