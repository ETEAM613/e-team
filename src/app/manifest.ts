import type { MetadataRoute } from "next";

// Icône quand on ajoute e-team à l'écran d'accueil du téléphone
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "e-team — La Torah Connectée",
    short_name: "e-team",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#6d3df5",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
