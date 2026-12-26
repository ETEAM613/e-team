import type { NextConfig } from "next";

// Consignes de protection données au navigateur, sur toutes les pages.
const PROTECT = [
  // Toujours en connexion chiffrée
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  // Le site ne peut pas être affiché à l'intérieur d'un autre (faux site qui ferait cliquer à l'insu de la personne)
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Caméra et micro ne sont pas cités : ils servent aux cours vidéo
  { key: "Permissions-Policy", value: "geolocation=(), usb=(), serial=(), bluetooth=(), hid=(), midi=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Les pages qui dépendent du compte connecté sont rendues à chaque visite.
  // Bibliothèques serveur gardées hors du bundle (connexion MySQL, envoi d'e-mails).
  serverExternalPackages: ["mysql2", "nodemailer"],
  // Vidéo de démonstration demandée par Google Play : accessible par son lien, jamais dans les résultats de recherche.
  async headers() {
    return [
      { source: "/:path*", headers: PROTECT },
      // Adresses qui contiennent un lien personnel : jamais transmises à un autre site
      ...["/reinitialiser", "/recu/:path*", "/recu-fiscal/:path*"].map((source) => ({ source, headers: [{ key: "Referrer-Policy", value: "no-referrer" }] })),
      { source: "/demo/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] },
    ];
  },
};

export default nextConfig;
