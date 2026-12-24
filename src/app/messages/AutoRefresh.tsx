"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Recharge la messagerie toutes les 6 secondes (et au retour sur la page) : nouveaux messages, « reçu » et « vu ». */
export default function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = setInterval(refresh, 6000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);
  return null;
}
