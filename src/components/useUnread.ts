"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/** Fait signe au serveur tant que la page est affichée (« en ligne »), et tient à jour la pastille des messages. */
export function useUnread(connected: boolean, initial: number) {
  const chatting = usePathname().startsWith("/messages");
  const [live, setLive] = useState<{ from: number; n: number } | null>(null);
  useEffect(() => {
    if (!connected) return;
    let on = true;
    const ping = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = (await (await fetch("/api/presence", { cache: "no-store" })).json()) as { unread: number };
        if (on) setLive({ from: initial, n: r.unread });
      } catch {}
    };
    const id = setInterval(ping, chatting ? 8_000 : 30_000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      on = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [connected, initial, chatting]);
  return live?.from === initial ? live.n : initial;
}
