import { useState } from "react";
import { router } from "expo-router";
import { ApiError } from "./api";
import { openPayment } from "./links";
import { canPayHere, paySheet, type Pay } from "./pay";
import { useSend } from "./useSend";

/**
 * Demande un paiement au site, puis ouvre le formulaire de carte dans l'application.
 * `kind` : « carte » (enregistrer), « confirme » (régler un don de parrainage) ou « merci » (don).
 */
export function usePay() {
  const { send, busy, error, setError } = useSend();
  const [paying, setPaying] = useState(false);

  /** Renvoie la réponse du site, ou null si elle a refusé. */
  async function pay<T extends Pay>(path: string, body: object, p: { kind: "carte" | "confirme" | "merci"; button: string; email?: string }) {
    const gift = p.kind === "merci";
    const r = await send<T>(path, { ...body, native: canPayHere(gift) });
    if (!r) return null;
    setPaying(true);
    try {
      if (r.sheet) {
        if (await paySheet(r.sheet, p.button, p.email)) router.push({ pathname: "/retour", params: { kind: p.kind, id: r.sheet.id } });
      } else if (r.url) await openPayment(r.url, gift);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Le paiement n'a pas pu s'ouvrir. Réessaie dans un instant.");
    } finally {
      setPaying(false);
    }
    return r;
  }
  return { pay, busy: busy || paying, error };
}
