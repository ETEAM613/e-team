import "server-only";
import { ASSOCIATION } from "@/lib/cerfa";
import type { Block } from "@/lib/legal";
import { TOPICS } from "@/lib/topics";

// Pages d'information de l'application (elle tutoie). Elles viennent du site :
// les modifier ici change l'application tout de suite, sans la republier.
// Un lien « /adresse » est traduit en écran par l'application.

type Page = { title: string; blocks: (Block | { steps: { t: string; d: string }[] } | { button: { label: string; to: string } } | { faq: { q: string; a: string }[] })[] };

export const APP_PAGES: Record<string, Page> = {
  "a-propos": {
    title: "Qui sommes-nous ?",
    blocks: [
      { h2: "Son Rav, son moment, son étude" },
      { p: "e-team est ouvert à tous, quel que soit le niveau de connaissance en Torah. Chacun fixe ses rendez-vous d'étude en ligne, à son rythme, avec un enseignant ou une enseignante qualifiée." },
      { p: "Beaucoup ne veulent plus seulement écouter des cours. Ils cherchent un lien, un échange, une vraie transmission : c'est pour eux qu'e-team existe." },
      { p: "« Fort de mon expérience en tant que directeur d'institutions d'étude, entouré de nombreux Avrekhim, Rabbanim et enseignants engagés, j'ai voulu créer un pont entre ceux qui veulent donner et ceux qui veulent recevoir. »" },
      { h2: "Ce que nous faisons" },
      {
        steps: [
          { t: "Pour les hommes", d: "Havruta, suivi avec des Rabbanim, études sur mesure." },
          { t: "Pour les femmes", d: "Entre femmes, avec des enseignantes qualifiées, même en journée." },
          { t: "Pour les enfants", d: "Kodech, renforcement scolaire, étude quotidienne." },
        ],
      },
      { h2: "Étudier, pas seulement écouter" },
      { list: ["Poser ses questions", "Exprimer ses doutes", "Recevoir une réponse personnalisée", "Échanger et progresser"] },
      { h2: "L'association" },
      { p: `e-team a été créé par l'association **${ASSOCIATION.name}**, qui le gère. C'est une association loi 1901, déclarée à la préfecture de police de Paris le 4 juin 2025.` },
      { list: [`Siège : ${ASSOCIATION.address}, ${ASSOCIATION.postal_code} ${ASSOCIATION.city}, France`, `RNA : ${ASSOCIATION.rna} — SIREN : ${ASSOCIATION.siren}`, "Contact : [contact@e-team.fr](mailto:contact@e-team.fr)"] },
      { button: { label: "Trouver un enseignant", to: "/enseignants" } },
    ],
  },
  "comment-ca-marche": {
    title: "Comment ça marche",
    blocks: [
      {
        steps: [
          { t: "Choisis", d: "Regarde les enseignants et les cours en direct." },
          { t: "Réserve", d: "Un jour, une heure, 30 minutes ou 1 heure. Tu reçois une confirmation." },
          { t: "Étudie", d: "Le cours se passe en vidéo dans l'application, ou par WhatsApp ou téléphone selon l'enseignant." },
          { t: "Tes débuts sont offerts", d: "Ils sont financés par nos donateurs, avec l'enseignant de ton choix." },
          { t: "Ton engagement", d: "Pour continuer : tu parraines l'étude d'un autre élève, ou tu te fais parrainer." },
        ],
      },
      { h2: "Je parraine" },
      {
        list: [
          "Chaque heure que tu étudies finance aussi l'étude d'un autre élève.",
          "5 niveaux : Argent ×1, Or ×2, Platine ×3, Diamant ×4, Diamant Prestige ×5.",
          "Chaque versement est un don, selon tes heures vraiment étudiées, avec reçu fiscal (CERFA) pour les dons en euros.",
        ],
      },
      { h2: "Je me fais parrainer" },
      { list: ["Tu expliques ta situation, en toute confidentialité.", "L'équipe étudie ta demande (justificatif ou appel si besoin).", "Tu reçois des heures d'étude offertes par la cagnotte."] },
      { h2: "Les façons d'étudier" },
      {
        steps: [
          { t: "Cours particulier", d: "Avec un enseignant, au jour et à l'heure choisis." },
          { t: "SOS", d: "Un cours tout de suite, sans rendez-vous. Mêmes conditions qu'un cours particulier." },
          { t: "Cours en direct", d: "En groupe, gratuit et ouvert à tous." },
          { t: "Binôme", d: "Entre pairs : trouve une personne de ton niveau pour étudier ensemble. Gratuit." },
        ],
      },
      { button: { label: "Une question ? Écris-nous", to: "/contact" } },
    ],
  },
  "devenir-enseignant": {
    title: "Devenir enseignant",
    blocks: [
      { p: "Rav, Avrekh, enseignante ou Morah : rejoins e-team et crée des liens d'étude durables avec tes élèves." },
      {
        list: [
          "**Tes horaires** : tu choisis tes disponibilités, et si tu donnes des cours immédiats (SOS).",
          "**Rien à gérer** : e-team s'occupe des réservations et des rappels.",
          "**La vidéo dans l'application** : pas de lien à envoyer.",
          "**Des cours en direct** : propose des cours de groupe gratuits, publiés après validation par l'équipe.",
          "**Des élèves partout** : France, Israël, Belgique, Canada…",
        ],
      },
      { h2: "Comment faire" },
      {
        steps: [
          { t: "Crée un compte enseignant", d: "Choisis « Enseigner » à l'inscription." },
          { t: "Remplis ta fiche", d: "Photo, présentation, matières et horaires." },
          { t: "L'équipe vérifie", d: "Diplômes et contrôle des antécédents." },
          { t: "Ta fiche est en ligne", d: "Tu reçois tes premières réservations." },
        ],
      },
      { p: "Tu as déjà un compte élève avec cette adresse ? Écris-nous, l'équipe t'expliquera comment enseigner." },
      { button: { label: "Écrire à l'équipe", to: "/contact" } },
    ],
  },
  questions: {
    title: "Questions fréquentes",
    blocks: [
      {
        faq: [
          { q: "Faut-il payer pour étudier ?", a: "Non. e-team est une association : tu commences gratuitement, tes débuts sont financés par nos donateurs. Ensuite, chacun choisit : parrainer l'étude d'un autre élève, ou se faire parrainer." },
          { q: "Comment fonctionne le parrainage ?", a: "En parrainant, tu étudies et tu fais étudier quelqu'un d'autre. Tu choisis un niveau (Argent, Or, Platine, Diamant, Diamant Prestige) et le don dépend de tes heures d'étude. Si tu n'en as pas les moyens, demande à être parrainé : la cagnotte t'offre des heures d'étude." },
          { q: "Comment se passe un cours ?", a: "En vidéo dans l'application, ou par WhatsApp ou téléphone selon l'enseignant. Tu ouvres ton cours et tu appuies sur le bouton pour entrer. Tu reçois aussi un e-mail de confirmation." },
          { q: "Avec qui vais-je étudier ?", a: "Les femmes étudient avec des enseignantes, les hommes avec des Rabbanim et des enseignants. Tu l'indiques une fois à l'inscription, et l'application s'adapte." },
          { q: "Comment sont choisis les enseignants ?", a: "Chaque enseignant est vérifié par l'équipe e-team : diplômes et contrôle des antécédents, avant toute mise en ligne de sa fiche." },
          { q: "À quoi servent les dons ?", a: "100 % des dons financent l'étude : les heures des élèves parrainés et le matériel des enseignants (tablettes). Les dons en euros donnent droit à un reçu fiscal." },
        ],
      },
      { button: { label: "Une autre question ? Écris-nous", to: "/contact" } },
    ],
  },
};

/** Pages « Étudier … » du site, en tutoyant. */
const TU: [string, string][] = [
  ["Un enseignant pour vous seul. Il avance à votre vitesse et répond à toutes vos questions.", "Un enseignant pour toi seul. Il avance à ta vitesse et répond à toutes tes questions."],
  ["Vous choisissez tout", "Tu choisis tout"],
  ["Depuis chez vous", "Depuis chez toi"],
  ["votre fils se sent", "ton fils se sent"],
  ["votre fille ose", "ta fille ose"],
  ["Vous gardez l'œil", "Tu gardes l'œil"],
  ["Le compte est à votre nom : vous choisissez l'enseignant et vous voyez tous", "Le compte est à ton nom : tu choisis l'enseignant et tu vois tous"],
  ["Le compte est à votre nom : vous choisissez l'enseignante et vous voyez tous", "Le compte est à ton nom : tu choisis l'enseignante et tu vois tous"],
  ["Votre enfant a du mal", "Ton enfant a du mal"],
  ["Vous ne comprenez rien", "Tu ne comprends rien"],
  ["à côté de vous", "à côté de toi"],
  ["Vous ne connaissez rien", "Tu ne connais rien"],
  ["Vous venez comme vous êtes, avec vos questions", "Tu viens comme tu es, avec tes questions"],
  ["si vous le souhaitez", "si tu le souhaites"],
  ["commencez par ce qui vous touche", "commence par ce qui te touche"],
  [
    "seul avec votre enseignant",
    "seul avec ton enseignant"
  ],
  [
    "Vous choisissez la matière",
    "Tu choisis la matière"
  ],
  [
    "à votre niveau",
    "à ton niveau"
  ],
  [
    "commence le cours avec vous",
    "commence le cours avec toi"
  ],
  [
    "Votre propre Rav, à l'heure qui vous convient. Vous posez vos questions, il s'adapte à votre niveau.",
    "Ton propre Rav, à l'heure qui te convient. Tu poses tes questions, il s'adapte à ton niveau."
  ],
  [
    "Votre rythme",
    "Ton rythme"
  ],
  [
    "De chez vous",
    "De chez toi"
  ],
  [
    "répond à vos questions",
    "répond à tes questions"
  ],
  [
    "de votre choix",
    "de ton choix"
  ],
  [
    "vous choisissez.",
    "tu choisis."
  ],
  [
    "que vous fixez",
    "que tu fixes"
  ],
  [
    "qui vous accompagne",
    "qui t'accompagne"
  ]
];
const tu = (text: string) => TU.reduce((t, [a, b]) => t.replace(a, b), text);

const links = (need: boolean) => TOPICS.filter((t) => !!t.need === need).map((t) => ({ button: { label: t.label, to: `/etudier/${t.slug}` } }));

APP_PAGES.etudier = {
  title: "Toutes les matières",
  blocks: [{ p: "Choisis ce que tu veux étudier, avec un enseignant, en direct." }, ...links(false), { h2: "Tu te reconnais ?" }, ...links(true)],
};
for (const t of TOPICS)
  APP_PAGES[`etudier-${t.slug}`] = {
    title: t.label,
    blocks: [
      { h2: tu(t.h1) },
      { p: tu(t.text) },
      { steps: t.points.map((x) => ({ t: tu(x.t), d: tu(x.d) })) },
      { button: t.by === "femme" ? { label: "Demander une enseignante", to: "/contact" } : { label: "Choisir un enseignant", to: t.kids ? "/enfants" : "/enseignants" } },
    ],
  };
