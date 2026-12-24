import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import type { LessonSummary, LiveSummary } from "@/components/Lists";
import { AppState } from "react-native";
import type { TeacherSummary } from "@/components/TeacherCard";
import { api, ApiError } from "./api";
import { setGuest } from "./links";
import { readToken, writeToken } from "./storage";

export type User = { firstName: string; lastName: string; email: string; gender: "homme" | "femme"; role: "eleve" | "parent" | "enseignant" | "admin" };
export type Home = {
  user: User;
  lessons: LessonSummary[];
  live: LiveSummary | null;
  subjects: { id: string; label: string }[];
  teachers: TeacherSummary[];
  /** Ce qui manque à l'élève pour réserver, et la page où le faire. */
  todo: { message: string; path: string | null } | null;
  /** Équipe e-team : nombre de choses à traiter dans l'administration (null pour les autres comptes). */
  admin?: number | null;
  /** Messages non lus, et demandes SOS en attente (enseignant). */
  unread: number;
  sos: number;
  teacherStatus: "draft" | "pending" | "approved" | "rejected" | null;
};

type Session = {
  ready: boolean;
  token: string | null;
  /** Dernières données de l'accueil (gardées d'un écran à l'autre). */
  home: Home | null;
  signIn: (token: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Message à afficher si le dernier chargement a échoué. */
  homeError: string;
  /** Recharge l'accueil (ne lance jamais d'erreur : voir homeError). */
  refresh: () => Promise<void>;
};

const Ctx = createContext<Session | null>(null);

export function useSession() {
  const s = use(Ctx);
  if (!s) throw new Error("useSession doit être utilisé dans <SessionProvider>");
  return s;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [home, setHome] = useState<Home | null>(null);

  useEffect(() => {
    readToken().then((t) => {
      setToken(t);
      setReady(true);
    });
  }, []);

  const [homeError, setHomeError] = useState("");
  // Demande en cours : évite les doublons et ignore la réponse d'un compte qui vient de se déconnecter
  const running = useRef<{ token: string; done: Promise<void> } | null>(null);

  const forget = useCallback(async () => {
    running.current = null;
    setHomeError("");
    await writeToken(null).catch(() => {});
    setToken(null);
    setHome(null);
  }, []);

  const signIn = useCallback(async (t: string) => {
    await writeToken(t);
    setHome(null);
    setToken(t);
  }, []);

  const signOut = useCallback(async () => {
    // Ferme aussi la session sur le site ; sans Internet, on se déconnecte quand même du téléphone
    await api("deconnexion", { token, body: {} }).catch(() => {});
    await forget();
  }, [token, forget]);

  const refresh = useCallback(async () => {
    if (!token) return;
    if (running.current?.token === token) return running.current.done;
    const run = { token, done: Promise.resolve() };
    running.current = run;
    run.done = (async () => {
      try {
        const data = await api<Home>("accueil", { token });
        if (running.current !== run) return;
        setHome(data);
        setHomeError("");
      } catch (err) {
        if (running.current !== run) return;
        if (err instanceof ApiError && err.status === 401) return await forget();
        setHomeError(err instanceof ApiError ? err.message : "Un problème est survenu. Réessaie.");
      } finally {
        if (running.current === run) running.current = null;
      }
    })();
    return run.done;
  }, [token, forget]);

  // Dès la connexion (ou l'ouverture de l'application avec un compte déjà connecté)
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener("change", (s) => s === "active" && refresh());
    return () => sub.remove();
  }, [refresh]);

  // Application ouverte : elle fait signe toutes les 30 s (« en ligne ») et met à jour les pastilles
  useEffect(() => {
    if (!token) return;
    const timer = setInterval(async () => {
      if (AppState.currentState === "background") return;
      const now = await api<{ unread: number }>("presence", { token }).catch(() => null);
      if (now) setHome((h) => (h && h.unread !== now.unread ? { ...h, unread: now.unread } : h));
    }, 30_000);
    return () => clearInterval(timer);
  }, [token]);

  useEffect(() => setGuest(!token), [token]);

  const value = useMemo(() => ({ ready, token, home, homeError, signIn, signOut, refresh }), [ready, token, home, homeError, signIn, signOut, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
