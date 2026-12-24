import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { ApiError } from "./api";

export type SaveState = { kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string };

/**
 * Enregistre tout seul, peu après chaque changement, puis quand on quitte l'écran ou l'application.
 * `save` lit les dernières valeurs. `hold` : un texte en cours de saisie n'est envoyé qu'une fois la case quittée.
 */
export function useAutoSave(save: () => Promise<unknown>, hold = false) {
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const latest = useRef(save);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // Un enregistrement à la fois, dans l'ordre
  const chain = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    latest.current = save;
  });

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!dirty.current) return chain.current;
    dirty.current = false;
    const run = latest.current;
    chain.current = chain.current.then(async () => {
      setState({ kind: "saving" });
      try {
        await run();
        setState({ kind: "saved" });
      } catch (err) {
        dirty.current = true;
        setState({ kind: "error", message: err instanceof ApiError ? err.message : "Un problème est survenu." });
      }
    });
    return chain.current;
  }, []);

  const later = useCallback((ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, ms);
  }, [flush]);

  /** `typing` : la personne est en train d'écrire. */
  const changed = useCallback((typing = false) => {
    dirty.current = true;
    clearTimeout(timer.current);
    if (!typing) later(700);
    else if (!hold) later(1500);
  }, [later, hold]);

  const left = useCallback(() => {
    if (dirty.current) later(200);
  }, [later]);

  /** Avant un envoi avec un bouton : on attend l'enregistrement en cours. */
  const settle = useCallback(async () => {
    clearTimeout(timer.current);
    dirty.current = false;
    await chain.current;
    setState({ kind: "idle" });
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") flush();
    });
    return () => {
      sub.remove();
      flush();
    };
  }, [flush]);

  return { state, changed, left, settle };
}
