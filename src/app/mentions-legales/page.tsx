import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Mentions légales" };

export default function LegalNoticePage() {
  return (
    <LegalPage title="Mentions légales" updated="21 décembre 2026">
      <h2>Éditeur du site</h2>
      <p>
        Le site <b>e-team.fr</b> est édité par l&apos;association <b>RESONANCE ETERNELLE</b>, association loi 1901.
      </p>
      <ul>
        <li>Siège : 8 boulevard de Magenta, 75010 Paris, France</li>
        <li>RNA : W751279497 — SIREN : 945 380 897</li>
        <li>
          Contact : <a href="mailto:contact@e-team.fr">contact@e-team.fr</a> — ou via la page <Link href="/contact">Contact</Link>
        </li>
        <li>Directeur de la publication : le président de l&apos;association</li>
      </ul>

      <h2>Hébergement</h2>
      <p>Hostinger International Ltd, 61 Lordou Vironos Street, 6023 Larnaca, Chypre — www.hostinger.fr</p>

      <h2>Propriété intellectuelle</h2>
      <p>
        Les textes, logos, illustrations et le nom « e-team » sont la propriété de l&apos;association RESONANCE ETERNELLE. Toute reproduction sans
        autorisation est interdite. Les photos et présentations des enseignants restent la propriété de leurs auteurs.
      </p>

      <h2>Données personnelles</h2>
      <p>
        Tout ce qui concerne vos données (compte, cours, dons, statistiques de visite) est expliqué dans la{" "}
        <Link href="/confidentialite">politique de confidentialité</Link>. Les règles d&apos;utilisation du site sont dans les{" "}
        <Link href="/conditions">conditions générales d&apos;utilisation</Link>.
      </p>
    </LegalPage>
  );
}
