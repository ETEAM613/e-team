import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Conditions générales d'utilisation" };

export default function TermsPage() {
  return (
    <LegalPage title="Conditions générales d'utilisation" updated="21 décembre 2026">
      <p>
        Ces conditions s&apos;appliquent à toute personne qui utilise le site e-team.fr, édité par l&apos;association RESONANCE ETERNELLE
        (voir les <Link href="/mentions-legales">mentions légales</Link>). En créant un compte, vous les acceptez, ainsi que la{" "}
        <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2>1. Le service</h2>
      <p>
        e-team met en relation des élèves et des enseignants de Torah pour des cours individuels en ligne, en direct. L&apos;association
        vérifie les profils des enseignants avant leur mise en ligne.
      </p>

      <h2>2. Votre compte</h2>
      <ul>
        <li>Les informations données à l&apos;inscription doivent être exactes. Un compte est personnel.</li>
        <li>Vous êtes responsable de votre mot de passe. Prévenez-nous si vous pensez qu&apos;il a été utilisé par quelqu&apos;un d&apos;autre.</li>
        <li>Un parent peut inscrire et suivre ses enfants depuis son propre compte ; il reste responsable de leur utilisation du site.</li>
      </ul>

      <h2>3. Respect et pudeur</h2>
      <ul>
        <li>Les échanges doivent rester respectueux, dans l&apos;esprit de l&apos;étude de la Torah.</li>
        <li>Les cours respectent la séparation hommes / femmes prévue par le site.</li>
        <li>
          Tout comportement inapproprié peut entraîner la suspension immédiate du compte. Vous pouvez signaler ou bloquer une personne depuis la messagerie, ou signaler un problème depuis la page du
          cours ou par la page <Link href="/contact">Contact</Link>.
        </li>
      </ul>

      <h2>4. Cours</h2>
      <ul>
        <li>Les horaires, la durée et les modalités d&apos;annulation sont indiqués au moment de la réservation.</li>
        <li>En cas d&apos;absence ou de problème technique, l&apos;élève et l&apos;enseignant le signalent sur la page du cours.</li>
        <li>Les enseignants sont seuls responsables du contenu de leur enseignement.</li>
      </ul>

      <h2>5. Dons et parrainages</h2>
      <ul>
        <li>Les dons sont versés à l&apos;association RESONANCE ETERNELLE. Ils sont payés de façon sécurisée par Stripe.</li>
        <li>Un parrain s&apos;engage sur le montant et le rythme qu&apos;il choisit ; il peut modifier ou arrêter son engagement depuis son compte.</li>
        <li>Les reçus fiscaux sont établis selon la réglementation en vigueur.</li>
      </ul>

      <h2>6. Statistiques et amélioration du site</h2>
      <p>
        Pour améliorer e-team, nous mesurons la façon dont le site est utilisé (pages vues, clics, recherches, provenance, pays et ville,
        enregistrement anonymisé des visites). Le détail est expliqué dans la <Link href="/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2>7. Responsabilité</h2>
      <p>
        L&apos;association fait son possible pour que le site fonctionne en continu, mais ne peut garantir l&apos;absence d&apos;interruption.
        Elle n&apos;est pas responsable d&apos;un usage du site contraire à ces conditions.
      </p>

      <h2>8. Modifications et droit applicable</h2>
      <p>
        Ces conditions peuvent évoluer ; la date de mise à jour est indiquée en haut de cette page. Elles sont soumises au droit français.
        Pour toute question : <a href="mailto:contact@e-team.fr">contact@e-team.fr</a>.
      </p>
    </LegalPage>
  );
}
