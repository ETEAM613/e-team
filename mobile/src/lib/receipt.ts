import { File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { SITE } from "./api";

/** Télécharge un reçu fiscal, puis propose de l'ouvrir, de l'enregistrer ou de l'envoyer. */
export async function openReceipt(number: string, path: string) {
  const file = await File.downloadFileAsync(SITE + path, new File(Paths.cache, `Recu-fiscal-${number.replace(/[^\w-]/g, "-")}.pdf`), { idempotent: true });
  await shareAsync(file.uri, { mimeType: "application/pdf", UTI: "com.adobe.pdf", dialogTitle: `Reçu fiscal ${number}` });
}
