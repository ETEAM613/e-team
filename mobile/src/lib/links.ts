import { Platform } from "react-native";
import * as Linking from "expo-linking";
import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";

/** Pages du site qui ont un autre nom dans l'application. */
const SCREENS: Record<string, Href> = {
  "/mon-engagement": "/engagement",
  "/enseignants": "/trouver",
  "/supprimer-mon-compte": "/supprimer",
  "/contact": "/contact",
  "/don": "/don",
  "/enfants": "/enfants",
  "/femmes": "/femmes",
  "/cours-en-direct": "/direct",
  "/binome": "/binome",
  "/transparence": "/transparence",
};

/** Sans compte, ces pages n'existent pas : on ouvre la recherche libre ou l'inscription. */
const GUEST: Record<string, Href> = { "/enseignants": "/decouvrir", "/mon-engagement": "/inscription", "/binome": "/inscription" };
let guest = true;
export const setGuest = (on: boolean) => void (guest = on);

/** Ouvre l'écran qui correspond à une adresse du site (les autres sont des pages d'information). */
export function openPath(path: string) {
  if (!path.startsWith("/")) return void Linking.openURL(path);
  router.push((guest ? GUEST[path] : undefined) ?? SCREENS[path] ?? { pathname: "/infos/[page]", params: { page: path.slice(1).replace("/", "-") } });
}

/**
 * Secours quand le formulaire de carte ne peut pas s'ouvrir dans l'application : page sécurisée Stripe, par-dessus l'application ; elle ramène ensuite sur l'écran « retour ».
 * Sur iPhone, Apple demande que les dons s'ouvrent dans Safari.
 */
export async function openPayment(url: string, gift = false) {
  if (gift && Platform.OS === "ios") await Linking.openURL(url);
  else await WebBrowser.openBrowserAsync(url);
}
