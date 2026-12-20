"use client";

import { useEffect, useState } from "react";

/**
 * Sur téléphone, la conversation occupe tout l'écran, comme WhatsApp :
 * en-tête en haut, messages au milieu, zone d'écriture en bas. Rien ne bouge,
 * même quand le clavier s'ouvre (on suit la partie visible de l'écran).
 * Sur ordinateur, elle reste à sa place dans la page.
 */
export default function ChatScreen({ children }: { children: React.ReactNode }) {
  const [box, setBox] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const vv = window.visualViewport;
    const update = () => {
      if (!mq.matches) return setBox(null);
      setBox({ top: vv?.offsetTop ?? 0, height: vv?.height ?? window.innerHeight });
    };
    const lock = () => {
      document.documentElement.style.overflow = mq.matches ? "hidden" : "";
      document.body.style.overflow = mq.matches ? "hidden" : "";
    };
    update();
    lock();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    mq.addEventListener("change", update);
    mq.addEventListener("change", lock);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      mq.removeEventListener("change", update);
      mq.removeEventListener("change", lock);
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <section
      className="fixed inset-x-0 top-0 z-[80] flex h-[100dvh] flex-col bg-white lg:static lg:z-auto lg:h-auto lg:min-h-0"
      style={box ? { top: box.top, height: box.height } : undefined}
    >
      {children}
    </section>
  );
}
