"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Remet la liste à jour toutes les 15 secondes, tant que la page est affichée. */
export default function Refresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 15_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
