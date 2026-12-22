import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Politique de confidentialité" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Politique de confidentialité" updated="21 décembre 2026">
      <p>
        Cette page explique quelles informations e-team recueille, pourquoi, combien de temps elles sont gardées et quels sont vos droits.
        Le responsable du traitement est l&apos;association RESONANCE ETERNELLE (8 boulevard de Magenta, 75010 Paris —{" "}
        <a href="mailto:contact@e-team.fr">contact@e-team.fr</a>).
      </p>

      <h2>1. Les informations que nous recueillons</h2>
      <ul>
        <li>
          <b>Votre compte</b> : prénom, nom, e-mail, mot de passe (enregistré chiffré, personne ne peut le lire), genre (pour respecter la
          séparation des cours hommes / femmes), fuseau horaire, et pour les enseignants leur présentation, photo et disponibilités.
        </li>
        <li>
          <b>Vos cours</b> : réservations, horaires, matières, messages échangés avec votre enseignant, comptes rendus de cours.
        </li>
        <li>
          <b>Vos dons et parrainages</b> : montant, date, nom et adresse pour le reçu fiscal. Les numéros de carte bancaire ne passent jamais
          par e-team : ils sont saisis directement chez <b>Stripe</b>, notre prestataire de paiement sécurisé.
        </li>
        <li>
          <b>Votre utilisation du site (statistiques)</b> : pages consultées, temps passé sur chaque page, boutons cliqués, filtres de recherche
          choisis, site d&apos;où vous venez (Google, WhatsApp…), type d&apos;appareil et de navigateur, pays et ville approximatifs. Le pays et la
          ville sont déduits de votre adresse IP au moment de la visite ; <b>l&apos;adresse IP elle-même n&apos;est pas conservée</b>. Ce que vous
          tapez dans les formulaires (mots de passe, messages) n&apos;est jamais enregistré par ce suivi.
        </li>
        <li>
          <b>Enregistrement anonymisé des visites</b> : nous utilisons <b>Microsoft Clarity</b>, qui enregistre la façon dont les pages sont
          utilisées (mouvements, clics, défilement) pour repérer ce qui bloque. Les champs de saisie sont masqués par Clarity.
        </li>
      </ul>

      <h2>2. Pourquoi</h2>
      <ul>
        <li>Faire fonctionner le service : créer votre compte, organiser vos cours, la vidéo, vous envoyer les e-mails utiles.</li>
        <li>Gérer les dons et parrainages et établir les reçus fiscaux (obligation légale).</li>
        <li>
          <b>Améliorer le site</b> : comprendre ce qui intéresse les visiteurs, où ils s&apos;arrêtent et ce qui les gêne. Les statistiques
          sont consultées uniquement par l&apos;équipe e-team et ne sont jamais vendues ni utilisées pour de la publicité.
        </li>
        <li>Assurer la sécurité du site et empêcher les abus.</li>
      </ul>

      <h2>3. Qui y a accès</h2>
      <p>L&apos;équipe e-team, et seulement pour les besoins décrits ici, ainsi que nos prestataires techniques :</p>
      <ul>
        <li>Hostinger (hébergement du site et des e-mails, Union européenne)</li>
        <li>Stripe (paiements)</li>
        <li>Daily (salle de cours vidéo)</li>
        <li>Expo, Apple et Google (notifications de l&apos;application mobile, seulement si vous les acceptez)</li>
        <li>Microsoft Clarity (statistiques d&apos;utilisation)</li>
        <li>ipwho.is et ip-api.com (pays et ville à partir de l&apos;adresse IP, sans conservation par e-team)</li>
      </ul>
      <p>Votre enseignant voit votre prénom, votre nom et les informations utiles à vos cours.</p>

      <h2>4. Combien de temps</h2>
      <ul>
        <li>Compte et messages : tant que votre compte existe. Vous pouvez le <Link href="/supprimer-mon-compte">supprimer vous-même</Link> à tout moment ; seul l&apos;historique des cours passés reste, sans votre nom.</li>
        <li>Signalements : la copie des derniers messages est gardée par l&apos;équipe, pour la sécurité de tous.</li>
        <li>Dons et reçus fiscaux : 10 ans (obligation comptable).</li>
        <li>Statistiques de visite : 13 mois maximum, puis effacées automatiquement.</li>
      </ul>

      <h2>5. Cookies et stockage dans le navigateur</h2>
      <ul>
        <li>
          <b>Connexion</b> : un cookie garde votre session ouverte. Il est indispensable.
        </li>
        <li>
          <b>Statistiques e-team</b> (« et_vid », « et_sid ») : un identifiant aléatoire qui permet de reconnaître votre navigateur d&apos;une
          visite à l&apos;autre. Durée : 13 mois maximum.
        </li>
        <li>
          <b>Microsoft Clarity</b> (« _clck », « _clsk ») : mesure d&apos;audience et enregistrement des visites. Durée : jusqu&apos;à 1 an.
        </li>
      </ul>
      <p>
        En utilisant le site et en créant un compte, vous acceptez ce fonctionnement. Vous pouvez à tout moment bloquer ou effacer ces
        cookies dans les réglages de votre navigateur, ou nous demander de ne plus être suivi.
      </p>

      <h2>6. Vos droits</h2>
      <p>
        Vous pouvez demander à voir, corriger ou supprimer vos données, vous opposer au suivi statistique ou recevoir une copie de vos
        données, en écrivant à <a href="mailto:contact@e-team.fr">contact@e-team.fr</a> ou par la page <Link href="/contact">Contact</Link>.
        Nous répondons sous un mois. Si vous estimez que vos droits ne sont pas respectés, vous pouvez vous adresser à la CNIL (www.cnil.fr).
      </p>
    </LegalPage>
  );
}
