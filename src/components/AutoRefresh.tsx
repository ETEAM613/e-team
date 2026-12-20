"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Recharge les données de la page toutes les `seconds` secondes (ex. attente d'un enseignant). Avec `goTo`, ouvre cette page. */
export default function AutoRefresh({ seconds = 8, goTo }: { seconds?: number; goTo?: string }) {
  const router = useRouter();
  useEffect(() => {
    if (goTo) {
      router.push(goTo);
      return;
    }
    const id = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds, goTo]);
  return null;
}
