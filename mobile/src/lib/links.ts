import { Platform } from "react-native";
import * as Linking from "expo-linking";
import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { SITE } from "./api";

/** Pages du site qui ont un autre nom dans l'application. */
const SCREENS: Record<string, Href> = {
  "/mon-engagement": "/engagement",
  "/enseignants": "/trouver",
  "/supprimer-mon-compte": "/supprimer",
  "/contact": "/contact",
  "/don": "/don",
  "/transparence": "/transparence",
};

/** Ouvre l'écran qui correspond à une adresse du site (les autres sont des pages d'information). */
export function openPath(path: string) {
  if (!path.startsWith("/")) return void Linking.openURL(path);
  router.push(SCREENS[path] ?? { pathname: "/infos/[page]", params: { page: path.slice(1) } });
}

/** Document du site (reçu fiscal), dans une fenêtre par-dessus l'application. */
export const openDocument = (path: string) => WebBrowser.openBrowserAsync(SITE + path);

/**
 * Page de paiement sécurisée Stripe, par-dessus l'application ; elle ramène ensuite sur l'écran « retour ».
 * Sur iPhone, Apple demande que les dons s'ouvrent dans Safari.
 */
export async function openPayment(url: string, gift = false) {
  if (gift && Platform.OS === "ios") await Linking.openURL(url);
  else await WebBrowser.openBrowserAsync(url);
}
