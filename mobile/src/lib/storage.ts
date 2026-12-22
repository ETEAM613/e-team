import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// Le jeton de connexion est gardé dans le coffre du téléphone (Keychain / Keystore).
// Dans un navigateur (essais uniquement), il est gardé dans le navigateur.
const KEY = "eteam_session";
const web = Platform.OS === "web";

export async function readToken(): Promise<string | null> {
  try {
    return web ? localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
  } catch {
    return null; // coffre illisible : la personne se reconnecte
  }
}

export async function writeToken(token: string | null) {
  if (web) {
    if (token) localStorage.setItem(KEY, token);
    else localStorage.removeItem(KEY);
  } else if (token) await SecureStore.setItemAsync(KEY, token);
  else await SecureStore.deleteItemAsync(KEY);
}

/** Petits réglages du téléphone. */
export async function readFlag(name: string): Promise<string | null> {
  try {
    return web ? localStorage.getItem(`eteam_${name}`) : await SecureStore.getItemAsync(`eteam_${name}`);
  } catch {
    return null;
  }
}

export async function writeFlag(name: string, value: string) {
  if (web) localStorage.setItem(`eteam_${name}`, value);
  else await SecureStore.setItemAsync(`eteam_${name}`, value);
}
