import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "./api";
import { useSession } from "./session";

/**
 * Charge une adresse du site et la recharge quand elle change.
 * Les anciennes données restent affichées pendant le rechargement ; une réponse en retard est ignorée.
 */
export function useApi<T>(path: string | null, { open = false }: { /** Lisible sans compte. */ open?: boolean } = {}) {
  const { token, refresh } = useSession();
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string }>({ path: null, data: null, error: "" });
  const last = useRef(0);

  const load = useCallback(async () => {
    if (!path || (!token && !open)) return;
    const mine = ++last.current;
    try {
      const data = await api<T>(path, { token });
      if (last.current === mine) setState({ path, data, error: "" });
    } catch (err) {
      if (last.current !== mine) return;
      // Session terminée : l'accueil s'en rend compte et ramène à la connexion
      if (err instanceof ApiError && err.status === 401) return void refresh();
      setState((s) => ({ path, data: s.data, error: err instanceof ApiError ? err.message : "Un problème est survenu. Réessaie." }));
    }
  }, [path, token, open, refresh]);

  useEffect(() => {
    const count = last;
    load();
    return () => void count.current++;
  }, [load]);

  return { data: state.data, error: state.path === path ? state.error : "", loading: state.path !== path, reload: load };
}
