import { Linking, Platform } from "react-native";
import { handleURLCallback, initPaymentSheet, initStripe, PaymentSheetError, presentPaymentSheet } from "@stripe/stripe-react-native";
import { ApiError } from "./api";
import { C } from "./theme";

/** Ce que le site répond : le formulaire de carte à ouvrir dans l'application, ou la page Stripe. */
export type Pay = { sheet?: { key: string; secret: string; kind: "setup" | "payment"; id: string }; url?: string | null };

/** Sur iPhone, Apple demande que les dons s'ouvrent dans Safari. */
export const canPayHere = (gift: boolean) => !(gift && Platform.OS === "ios");

const RETURN = "eteam://stripe-redirect";
if (Platform.OS === "ios") Linking.addEventListener("url", (e) => void handleURLCallback(e.url));

/** Formulaire de carte Stripe, dans l'application. Renvoie faux si la personne l'a fermé. */
export async function paySheet(sheet: NonNullable<Pay["sheet"]>, button: string, email?: string): Promise<boolean> {
  await initStripe({ publishableKey: sheet.key, urlScheme: "eteam" });
  const { error } = await initPaymentSheet({
    merchantDisplayName: "e-team",
    ...(sheet.kind === "setup" ? { setupIntentClientSecret: sheet.secret } : { paymentIntentClientSecret: sheet.secret }),
    returnURL: RETURN,
    primaryButtonLabel: button,
    style: "alwaysLight",
    defaultBillingDetails: email ? { email } : undefined,
    appearance: { colors: { primary: C.brand600 }, shapes: { borderRadius: 14 }, primaryButton: { shapes: { borderRadius: 26 } } },
  });
  if (error) throw new ApiError("Le paiement n'a pas pu s'ouvrir. Réessaie dans un instant.", 0);
  const r = await presentPaymentSheet();
  if (r.didCancel || r.error?.code === PaymentSheetError.Canceled) return false;
  if (r.error) throw new ApiError(r.error.localizedMessage ?? "Le paiement n'est pas passé. Réessaie, ou prends une autre carte.", 0);
  return true;
}
