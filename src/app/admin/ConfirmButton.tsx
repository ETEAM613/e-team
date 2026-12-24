"use client";

import { useState, useTransition, type ReactNode } from "react";

/** Bouton d'une action importante : un deuxième appui la confirme. */
export default function ConfirmButton({ action, children, sure, className }: { action: () => Promise<unknown>; children: ReactNode; sure: string; className: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, start] = useTransition();
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={className}>{children}</button>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-2xl bg-rose-50 p-2 text-sm">
      <span className="px-1 font-semibold text-rose-900">{sure}</span>
      <button type="button" disabled={busy} onClick={() => start(async () => { await action(); setAsking(false); })} className="min-h-9 rounded-full bg-rose-600 px-4 font-bold text-white disabled:opacity-50">Oui</button>
      <button type="button" disabled={busy} onClick={() => setAsking(false)} className="min-h-9 rounded-full bg-white px-4 font-bold">Non</button>
    </span>
  );
}
