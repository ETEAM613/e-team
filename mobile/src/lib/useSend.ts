import { useCallback, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { useSession } from "./session";

/** Envoie une demande au site : gère l'attente, le message d'erreur et les doubles appuis. Renvoie null si ça a échoué. */
export function useSend() {
  const { token, refresh } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);

  const send = useCallback(
    async <T,>(path: string, body: unknown = {}): Promise<T | null> => {
      if (running.current) return null;
      running.current = true;
      setBusy(true);
      setError("");
      try {
        return await api<T>(path, { token, body });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) refresh();
        setError(err instanceof ApiError ? err.message : "Un problème est survenu. Réessaie.");
        return null;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [token, refresh],
  );
  return { send, busy, error, setError };
}
