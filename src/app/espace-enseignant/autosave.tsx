"use client";

import { startTransition, useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";

/** Lance `save` une seconde après le dernier changement de `value` (jamais à l'ouverture de la page). */
export function useAutoSave(value: string, save: () => void) {
  const latest = useRef(save);
  const known = useRef(value);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => {
    if (known.current === value) return;
    const t = setTimeout(() => {
      known.current = value;
      startTransition(() => latest.current());
    }, 1000);
    return () => clearTimeout(t);
  }, [value]);
}

export type SaveState = { kind: "idle" | "saving" | "saved" } | { kind: "error"; message: string };

/** Fiche de l'enseignant : chaque case cochée, chaque texte et la photo partent tout seuls. */
export function useProfileAutoSave(form: RefObject<HTMLFormElement | null>, photo: string, live: boolean) {
  const router = useRouter();
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dirty = useRef(false);
  const savedPhoto = useRef(photo);
  const savedOnce = useRef(false);
  // Un enregistrement à la fois, dans l'ordre
  const chain = useRef<Promise<void>>(Promise.resolve());

  const save = useCallback(() => {
    clearTimeout(timer.current);
    if (!dirty.current || !form.current) return;
    dirty.current = false;
    const data = new FormData(form.current);
    data.set("intent", "auto");
    const newPhoto = String(data.get("photo") ?? "");
    // La photo ne repart que si elle a changé
    if (newPhoto === savedPhoto.current) data.set("photo", "");
    chain.current = chain.current.then(async () => {
      setState({ kind: "saving" });
      try {
        // keepalive : l'envoi se termine même si la personne quitte la page (interdit par le navigateur avec une photo, trop lourde)
        const res = await fetch("/api/fiche-enseignant", { method: "POST", body: data, keepalive: !data.get("photo") });
        const r = (await res.json()) as { error?: string };
        if (!res.ok) {
          dirty.current = true;
          return setState({ kind: "error", message: r.error ?? "" });
        }
        savedPhoto.current = newPhoto;
        savedOnce.current = true;
        setState({ kind: "saved" });
      } catch {
        dirty.current = true;
        setState({ kind: "error", message: "Pas de connexion. Vérifiez Internet." });
      }
    });
  }, [form]);

  /** `typing` : la personne est en train d'écrire. */
  const changed = (typing: boolean) => {
    dirty.current = true;
    clearTimeout(timer.current);
    if (!typing) timer.current = setTimeout(save, 600);
    else if (!live) timer.current = setTimeout(save, 1500);
  };
  /** On quitte une case : ce qui y est écrit est enregistré. */
  const left = () => {
    if (!dirty.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 300);
  };
  /** Avant un envoi avec un bouton : on attend l'enregistrement en cours. */
  const settle = () => {
    clearTimeout(timer.current);
    dirty.current = false;
    return chain.current.then(() => setState({ kind: "idle" }));
  };

  // Page fermée ou mise en arrière-plan (sur téléphone, choisir une photo peut la recharger) : on enregistre tout de suite
  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", hide);
    addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      removeEventListener("pagehide", save);
    };
  }, [save]);

  // En quittant la page : le navigateur oublie l'ancienne version, pour ne pas la réafficher avec « Précédent »
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (savedOnce.current) router.refresh();
    },
    [router],
  );

  return { state, changed, left, settle };
}

export function SaveBadge({ state, live }: { state: SaveState; live: boolean }) {
  const error = state.kind === "error";
  return (
    <p
      role="status"
      className={`sticky top-[80px] z-20 flex w-fit items-center gap-2 rounded-full px-4 py-2 text-sm font-bold shadow-sm ring-1 ${error ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-emerald-50 text-emerald-800 ring-emerald-100"}`}
    >
      {state.kind === "saving" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : error ? <CircleAlert className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
      {state.kind === "saving" ? "Enregistrement…" : error ? `Pas encore enregistré. ${state.message}` : state.kind === "saved" ? "Enregistré" : live ? "Vos changements s'enregistrent tout seuls" : "Tout s'enregistre tout seul : vous pouvez finir plus tard"}
    </p>
  );
}
