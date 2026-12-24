// Case cochée à l'inscription. Les comptes plus anciens la cochent une seule fois, avant leur première vidéo.
// L'application tutoie, le site vouvoie.
const check = "J'accepte les conditions générales, dont le suivi des cours vidéo par l'équipe e-team, pour la sécurité.";
export const VIDEO_TERMS = {
  vous: { title: "Avant d'entrer", check, missing: "Cochez la case pour entrer dans le cours." },
  tu: { title: "Avant d'entrer", check, missing: "Coche la case pour entrer dans le cours." },
};
