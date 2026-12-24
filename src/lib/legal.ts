// Textes légaux, écrits une seule fois : affichés par le site et par l'application mobile.
// **gras** · [texte du lien](/adresse)

export type Block = { h2: string } | { p: string } | { list: string[] };
export type LegalText = { title: string; updated: string; blocks: Block[] };

export const LEGAL = {
  "conditions": {
    title: "Conditions générales d'utilisation",
    updated: "25 décembre 2026",
    blocks: [
      { p: "Ces conditions s'appliquent à toute personne qui utilise le site e-team.fr, édité par l'association RESONANCE ETERNELLE (voir les [mentions légales](/mentions-legales)). En créant un compte, vous les acceptez, ainsi que la [politique de confidentialité](/confidentialite)." },
      { h2: "1. Le service" },
      { p: "e-team met en relation des élèves et des enseignants de Torah pour des cours individuels en ligne, en direct. L'association vérifie les profils des enseignants avant leur mise en ligne." },
      { h2: "2. Votre compte" },
      { list: ["Les informations données à l'inscription doivent être exactes. Un compte est personnel.", "Vous êtes responsable de votre mot de passe. Prévenez-nous si vous pensez qu'il a été utilisé par quelqu'un d'autre.", "Un parent peut inscrire et suivre ses enfants depuis son propre compte ; il reste responsable de leur utilisation du site."] },
      { h2: "3. Respect et pudeur" },
      { list: ["Les échanges doivent rester respectueux, dans l'esprit de l'étude de la Torah.", "Les cours respectent la séparation hommes / femmes prévue par le site.", "Tout comportement inapproprié peut entraîner la suspension immédiate du compte. Vous pouvez signaler ou bloquer une personne depuis la messagerie, ou signaler un problème depuis la page du cours ou par la page [Contact](/contact)."] },
      { h2: "4. Cours" },
      { list: ["Les horaires, la durée et les modalités d'annulation sont indiqués au moment de la réservation.", "En cas d'absence ou de problème technique, l'élève et l'enseignant le signalent sur la page du cours.", "Les enseignants sont seuls responsables du contenu de leur enseignement.", "**Sécurité des cours vidéo** : pour protéger tout le monde, et surtout les enfants, l'équipe e-team peut voir et écouter un cours vidéo en direct, à tout moment, sans que les participants soient prévenus à cet instant. C'est rappelé pendant chaque cours. Les cours ne sont pas enregistrés. Chacun l'accepte en cochant une case avant sa première vidéo ; un parent l'accepte aussi pour ses enfants."] },
      { h2: "5. Dons et parrainages" },
      { list: ["Les dons sont versés à l'association RESONANCE ETERNELLE. Ils sont payés de façon sécurisée par Stripe.", "Un parrain s'engage sur le montant et le rythme qu'il choisit ; il peut modifier ou arrêter son engagement depuis son compte.", "Les reçus fiscaux sont établis selon la réglementation en vigueur."] },
      { h2: "6. Statistiques et amélioration du site" },
      { p: "Pour améliorer e-team, nous mesurons la façon dont le site est utilisé (pages vues, clics, recherches, provenance, pays et ville, enregistrement anonymisé des visites). Le détail est expliqué dans la [politique de confidentialité](/confidentialite)." },
      { h2: "7. Responsabilité" },
      { p: "L'association fait son possible pour que le site fonctionne en continu, mais ne peut garantir l'absence d'interruption. Elle n'est pas responsable d'un usage du site contraire à ces conditions." },
      { h2: "8. Modifications et droit applicable" },
      { p: "Ces conditions peuvent évoluer ; la date de mise à jour est indiquée en haut de cette page. Elles sont soumises au droit français. Pour toute question : [contact@e-team.fr](mailto:contact@e-team.fr)." },
    ],
  },
  "confidentialite": {
    title: "Politique de confidentialité",
    updated: "25 décembre 2026",
    blocks: [
      { p: "Cette page explique quelles informations e-team recueille, pourquoi, combien de temps elles sont gardées et quels sont vos droits. Le responsable du traitement est l'association RESONANCE ETERNELLE (8 boulevard de Magenta, 75010 Paris — [contact@e-team.fr](mailto:contact@e-team.fr))." },
      { h2: "1. Les informations que nous recueillons" },
      { list: ["**Votre compte** : prénom, nom, e-mail, mot de passe (enregistré chiffré, personne ne peut le lire), genre (pour respecter la séparation des cours hommes / femmes), fuseau horaire, et pour les enseignants leur présentation, photo et disponibilités.", "**Vos cours** : réservations, horaires, matières, messages échangés avec votre enseignant ou votre binôme (la personne à qui vous écrivez voit si vous avez reçu et ouvert ses messages), date de votre dernière visite, comptes rendus de cours.", "**Votre demande de binôme** (si vous en publiez une) : votre prénom, votre ville et votre texte sont visibles par les autres comptes du même genre. Votre nom, votre e-mail et votre téléphone ne sont jamais affichés.", "**Vos dons et parrainages** : montant, date, nom et adresse pour le reçu fiscal. Les numéros de carte bancaire ne passent jamais par e-team : ils sont saisis directement chez **Stripe**, notre prestataire de paiement sécurisé.", "**Votre utilisation du site (statistiques)** : pages consultées, temps passé sur chaque page, boutons cliqués, filtres de recherche choisis, site d'où vous venez (Google, WhatsApp…), type d'appareil et de navigateur, pays et ville approximatifs. Le pays et la ville sont déduits de votre adresse IP au moment de la visite ; **l'adresse IP elle-même n'est pas conservée**. Ce que vous tapez dans les formulaires (mots de passe, messages) n'est jamais enregistré par ce suivi.", "**Enregistrement anonymisé des visites** : nous utilisons **Microsoft Clarity**, qui enregistre la façon dont les pages sont utilisées (mouvements, clics, défilement) pour repérer ce qui bloque. Les champs de saisie sont masqués par Clarity."] },
      { h2: "2. Pourquoi" },
      { list: ["Faire fonctionner le service : créer votre compte, organiser vos cours, la vidéo, vous envoyer les e-mails utiles.", "Gérer les dons et parrainages et établir les reçus fiscaux (obligation légale).", "**Améliorer le site** : comprendre ce qui intéresse les visiteurs, où ils s'arrêtent et ce qui les gêne. Les statistiques sont consultées uniquement par l'équipe e-team et ne sont jamais vendues ni utilisées pour de la publicité.", "Assurer la sécurité du site et empêcher les abus."] },
      { h2: "3. Qui y a accès" },
      { p: "L'équipe e-team, et seulement pour les besoins décrits ici, ainsi que nos prestataires techniques :" },
      { list: ["Hostinger (hébergement du site et des e-mails, Union européenne)", "Stripe (paiements)", "Daily (salle de cours vidéo)", "Expo, Apple et Google (notifications de l'application mobile, seulement si vous les acceptez)", "Microsoft Clarity (statistiques d'utilisation)", "ipwho.is et ip-api.com (pays et ville à partir de l'adresse IP, sans conservation par e-team)"] },
      { p: "**Cours vidéo** : pour la sécurité de tous, et surtout des enfants, l'équipe e-team peut voir et écouter un cours vidéo en direct, sans que les participants soient prévenus à cet instant. Seule l'équipe y a accès, et seulement pour cette raison. Les cours ne sont pas enregistrés. Nous gardons seulement la trace de ce passage (date et cours concerné)." },
      { p: "Votre enseignant voit votre prénom, votre nom et les informations utiles à vos cours." },
      { h2: "4. Combien de temps" },
      { list: ["Compte et messages : tant que votre compte existe. Vous pouvez le [supprimer vous-même](/supprimer-mon-compte) à tout moment ; seul l'historique des cours passés reste, sans votre nom.", "Signalements : la copie des derniers messages est gardée par l'équipe, pour la sécurité de tous.", "Dons et reçus fiscaux : 10 ans (obligation comptable).", "Statistiques de visite : 13 mois maximum, puis effacées automatiquement."] },
      { h2: "5. Cookies et stockage dans le navigateur" },
      { list: ["**Connexion** : un cookie garde votre session ouverte. Il est indispensable.", "**Statistiques e-team** (« et_vid », « et_sid ») : un identifiant aléatoire qui permet de reconnaître votre navigateur d'une visite à l'autre. Durée : 13 mois maximum.", "**Microsoft Clarity** (« _clck », « _clsk ») : mesure d'audience et enregistrement des visites. Durée : jusqu'à 1 an."] },
      { p: "En utilisant le site et en créant un compte, vous acceptez ce fonctionnement. Vous pouvez à tout moment bloquer ou effacer ces cookies dans les réglages de votre navigateur, ou nous demander de ne plus être suivi." },
      { h2: "6. Vos droits" },
      { p: "Vous pouvez demander à voir, corriger ou supprimer vos données, vous opposer au suivi statistique ou recevoir une copie de vos données, en écrivant à [contact@e-team.fr](mailto:contact@e-team.fr) ou par la page [Contact](/contact). Nous répondons sous un mois. Si vous estimez que vos droits ne sont pas respectés, vous pouvez vous adresser à la CNIL (www.cnil.fr)." },
    ],
  },
  "mentions-legales": {
    title: "Mentions légales",
    updated: "21 décembre 2026",
    blocks: [
      { h2: "Éditeur du site" },
      { p: "Le site **e-team.fr** est édité par l'association **RESONANCE ETERNELLE**, association loi 1901." },
      { list: ["Siège : 8 boulevard de Magenta, 75010 Paris, France", "RNA : W751279497 — SIREN : 945 380 897", "Contact : [contact@e-team.fr](mailto:contact@e-team.fr) — ou via la page [Contact](/contact)", "Directeur de la publication : le président de l'association"] },
      { h2: "Hébergement" },
      { p: "Hostinger International Ltd, 61 Lordou Vironos Street, 6023 Larnaca, Chypre — www.hostinger.fr" },
      { h2: "Propriété intellectuelle" },
      { p: "Les textes, logos, illustrations et le nom « e-team » sont la propriété de l'association RESONANCE ETERNELLE. Toute reproduction sans autorisation est interdite. Les photos et présentations des enseignants restent la propriété de leurs auteurs." },
      { h2: "Données personnelles" },
      { p: "Tout ce qui concerne vos données (compte, cours, dons, statistiques de visite) est expliqué dans la [politique de confidentialité](/confidentialite). Les règles d'utilisation du site sont dans les [conditions générales d'utilisation](/conditions)." },
    ],
  },
} satisfies Record<string, LegalText>;
