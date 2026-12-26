import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Les pages qui dépendent du compte connecté sont rendues à chaque visite.
  // Bibliothèques serveur gardées hors du bundle (connexion MySQL, envoi d'e-mails).
  serverExternalPackages: ["mysql2", "nodemailer"],
  // Vidéo de démonstration demandée par Google Play : accessible par son lien, jamais dans les résultats de recherche.
  async headers() {
    return [{ source: "/demo/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }] }];
  },
};

export default nextConfig;
