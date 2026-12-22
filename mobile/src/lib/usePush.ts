import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import * as Linking from "expo-linking";
import { ApiError } from "./api";
import { pushState, turnOff, turnOn, type PushState } from "./push";
import { useSession } from "./session";

/** État des notifications sur ce téléphone, et de quoi les activer ou les arrêter. */
export function usePush() {
  const { token } = useSession();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const check = useCallback(() => void pushState().then(setState, () => setState("unavailable")), []);
  useEffect(() => {
    check();
    // Au retour des réglages du téléphone
    const sub = AppState.addEventListener("change", (s) => s === "active" && check());
    return () => sub.remove();
  }, [check]);

  const toggle = useCallback(
    async (on: boolean) => {
      if (!token || busy) return;
      if (on && state === "refused") return void Linking.openSettings();
      setBusy(true);
      setError("");
      try {
        if (on) setState(await turnOn(token));
        else {
          await turnOff(token);
          setState("off");
        }
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Les notifications n'ont pas pu être activées. Réessaie.");
      }
      setBusy(false);
    },
    [token, busy, state],
  );
  return { state, busy, error, toggle };
}
