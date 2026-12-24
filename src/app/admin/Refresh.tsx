"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Remet la page à jour toute seule, tant qu'elle est affichée. */
export default function Refresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}
