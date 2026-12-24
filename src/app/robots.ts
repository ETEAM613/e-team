import type { MetadataRoute } from "next";

const SITE = (process.env.SITE_URL ?? "https://e-team.fr").replace(/\/$/, "");

// Google peut lire les pages publiques ; les espaces privés restent hors des résultats.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/mon-compte", "/mon-engagement", "/paiement", "/messages", "/espace-enseignant", "/cours/", "/recu/", "/recu-fiscal/", "/reinitialiser"],
    },
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
