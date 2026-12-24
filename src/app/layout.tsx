import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import { ASSOCIATION } from "@/lib/cerfa";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import JsonLd from "@/components/JsonLd";
import { SITE } from "@/lib/site";
import Tracker from "@/components/Tracker";
import { getCurrentUser, insideApp } from "@/lib/server/auth";
import { unreadCount } from "@/lib/server/messages";
import { openSosForTeacher } from "@/lib/server/sos";
import { engagementOf, sendChoiceEmailOnce } from "@/lib/server/engagement";
import Link from "next/link";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const DESCRIPTION =
  "Étudiez la Torah en direct avec un Rav ou une enseignante qualifiée. Association : l'étude offerte à tous, cours en direct gratuits, cours immédiats (SOS) et binômes d'étude.";

export const metadata: Metadata = {
  // Adresse du site : sert à fabriquer les liens complets de l'image d'aperçu (WhatsApp, Google…)
  metadataBase: new URL(SITE),
  // Une seule adresse officielle par page pour Google (www. ou paramètres : même page)
  alternates: { canonical: "./" },
  applicationName: "e-team",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "e-team",
    title: "e-team — La Torah Connectée",
    description: DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "e-team — La Torah Connectée", description: DESCRIPTION },
  title: {
    default: "Cours de Torah en ligne avec un Rav · e-team",
    template: "%s · e-team",
  },
  description: DESCRIPTION,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  const inApp = await insideApp();
  const unread = user ? await unreadCount(user.id) : 0;
  const sos = user?.role === "enseignant" ? (await openSosForTeacher(user)).length : 0;
  // Après le premier cours : alerte dans le compte + un e-mail explicatif (une seule fois)
  const eng = user?.role === "eleve" ? await engagementOf(user) : null;
  if (user && eng?.block === "choice_required") await sendChoiceEmailOnce(user);
  return (
    <html lang="fr" className={`${jakarta.variable} ${bricolage.variable} h-full antialiased`}>
      {/* Personne connectée : Clarity voit les clics, jamais les textes (messages, noms, enfants) */}
      <body data-clarity-mask={user ? "true" : undefined} className="min-h-full flex flex-col">
        {/* Pour Google : nom et logo de l'organisation (affichés dans les résultats de recherche) */}
        <JsonLd
          data={{
            "@graph": [
              {
                "@type": "EducationalOrganization",
                "@id": `${SITE}/#association`,
                name: "e-team",
                legalName: ASSOCIATION.name,
                alternateName: "e-team — La Torah Connectée",
                description: DESCRIPTION,
                email: "contact@e-team.fr",
                address: { "@type": "PostalAddress", streetAddress: ASSOCIATION.address, postalCode: ASSOCIATION.postal_code, addressLocality: ASSOCIATION.city, addressCountry: "FR" },
                url: SITE,
                logo: `${SITE}/icon-512.png`,
              },
              { "@type": "WebSite", "@id": `${SITE}/#site`, name: "e-team", alternateName: ["e-team Torah", "e-team.fr"], url: SITE, inLanguage: "fr", publisher: { "@id": `${SITE}/#association` } },
            ],
          }}
        />
        {!inApp && <Header user={user ? { firstName: user.firstName, gender: user.gender, role: user.role, unread, sos } : null} />}
        {eng?.block === "choice_required" && (
          <div className="bg-gradient-to-r from-brand-600 to-indigo-700 px-4 py-3 text-center text-sm font-semibold text-white">
            Pour continuer à réserver, choisissez : parrainer un élève, ou vous faire parrainer.{" "}
            <Link href="/mon-engagement" className="ml-1 inline-block rounded-full bg-white px-3 py-1 font-bold text-brand-700">Choisir</Link>
          </div>
        )}
        <main className="flex-1">{children}</main>
        {!inApp && <Footer hideWomen={user?.gender === "homme"} />}
        {!inApp && <WhatsAppButton />}
        <Tracker skip={user?.role === "admin"} userId={user?.id ?? null} role={user?.role ?? null} />
      </body>
    </html>
  );
}
