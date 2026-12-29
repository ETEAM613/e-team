/** Réglages publics du site. */

/** Numéro WhatsApp de l'équipe (format international sans « + » ni espaces, ex. 33612345678). Vide = bouton masqué. */
export const WHATSAPP_NUMBER = "972507482863";

export const whatsappLink = (text = "Bonjour e-team, ") =>
  WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}` : null;

export const CONTACT_SUBJECTS = ["Question générale", "Choisir un enseignant", "Parrainage", "Devenir enseignant", "Signaler un problème"];

/** Raisons proposées pour signaler une personne dans la messagerie. */
export const REPORT_REASONS = ["Propos déplacés ou insultes", "Manque de pudeur (tsniout)", "Harcèlement", "Danger pour un enfant", "Arnaque ou demande d'argent", "Autre"];

/** Adresse publique du site, sans barre finale. */
export const SITE = (process.env.SITE_URL ?? "https://e-team.fr").replace(/\/$/, "");

/** Fil d'Ariane pour Google : [nom, chemin]. */
export const breadcrumb = (...items: [string, string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: [["Accueil", ""] as [string, string], ...items].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })),
});

// Application Android, en ligne depuis le 29 décembre 2026
export const PLAY_STORE = "https://play.google.com/store/apps/details?id=fr.eteam.app";
