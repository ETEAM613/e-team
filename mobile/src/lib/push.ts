import Constants from "expo-constants";
import { getCalendars } from "expo-localization";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { api } from "./api";
import { readFlag, writeFlag } from "./storage";
import { C } from "./theme";

export type PushState = "on" | "off" | "refused" | "unavailable";

// Application ouverte : la notification s'affiche quand même, sans bruit inutile
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

async function deviceToken() {
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

/** Donne ce téléphone au site ; le fuseau sert à ne rien envoyer pendant Chabbat et les fêtes. */
const register = async (token: string) => api("appareil", { token, body: { token: await deviceToken(), tz: getCalendars()[0]?.timeZone ?? "" } });

export async function pushState(): Promise<PushState> {
  if (!projectId) return "unavailable";
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status === "granted") return (await readFlag("push")) === "off" ? "off" : "on";
  return canAskAgain ? "off" : "refused";
}

/** Demande l'autorisation du téléphone, puis active. */
export async function turnOn(token: string): Promise<PushState> {
  if (!projectId) return "unavailable";
  // Android : la demande d'autorisation n'apparaît que si un canal existe
  if (Platform.OS === "android")
    // eslint-disable-next-line import/namespace -- AndroidImportance existe bien, l'outil de contrôle ne le voit pas
    await Notifications.setNotificationChannelAsync("default", { name: "Cours et messages", importance: Notifications.AndroidImportance.HIGH, lightColor: C.brand600 });
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== "granted") return "refused";
  await register(token);
  await writeFlag("push", "on");
  return "on";
}

export async function turnOff(token: string) {
  await api("appareil", { token, body: { token: await deviceToken(), on: false } });
  await writeFlag("push", "off");
}

/**
 * Dès la connexion, puis à chaque ouverture : les notifications sont actives, sauf si la personne les a coupées dans « Moi ».
 * La question du téléphone (« Autoriser ? ») n'est posée qu'une fois ; ensuite on redonne seulement son numéro au site, car il peut changer.
 */
export async function startPush(token: string) {
  if (!projectId || (await readFlag("push")) === "off") return;
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status !== "granted") {
    if (!canAskAgain || (await readFlag("push_asked"))) return;
    await writeFlag("push_asked", "1");
  }
  await turnOn(token);
}
