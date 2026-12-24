"use client";

import { useState, useSyncExternalStore } from "react";
import { btn } from "@/components/ui";

const never = () => () => {};
// Même contrôle que Daily : sans accès possible à la caméra, sa fenêtre affiche seulement « Browser not supported ».
// C'est le cas quand le site est ouvert à l'intérieur d'une autre application (Instagram, Google, Gmail…).
const canVideo = () => !!navigator.mediaDevices?.getUserMedia && typeof MediaStreamTrack !== "undefined";

type AppWindow = Window & { ReactNativeWebView?: { postMessage: (message: string) => void } };
const inApp = () => !!(window as AppWindow).ReactNativeWebView;

/** Administration ouverte dans l'application : la vidéo s'ouvre avec la salle de l'application. */
function AppVideo({ src, team }: { src: string; team: boolean }) {
  const open = () => (window as AppWindow).ReactNativeWebView?.postMessage(JSON.stringify({ video: src, watch: team }));
  return (
    <div className="p-6 text-center">
      <button type="button" className={btn.light} onClick={open}>Ouvrir la vidéo</button>
    </div>
  );
}

/** Salle vidéo intégrée. Si ce navigateur ne peut pas l'ouvrir, une explication simple la remplace. `team` : page de l'équipe. */
export default function VideoFrame({ src, title, screen = true, team = false }: { src: string; title: string; screen?: boolean; team?: boolean }) {
  const ok = useSyncExternalStore(never, canVideo, () => true);
  const app = useSyncExternalStore(never, inApp, () => false);
  const [copied, setCopied] = useState(false);
  if (app) return <AppVideo src={src} team={!screen} />;
  if (ok) {
    return (
      <>
        <iframe src={src} allow={`camera; microphone; fullscreen; autoplay${screen ? "; display-capture" : ""}`} className="h-[72vh] min-h-[480px] w-full" title={title} />
        {team && (
          <p className="bg-white p-4 text-sm">
            La vidéo ne s&apos;affiche pas ? <a href={src} target="_blank" rel="noreferrer" className="font-bold text-brand-700 underline">Ouvrir en grand</a>
          </p>
        )}
      </>
    );
  }
  return (
    <div className="space-y-4 bg-white p-6 sm:p-8">
      <h2 className="text-xl font-extrabold">La vidéo ne peut pas s&apos;ouvrir ici</h2>
      <p>Ouvrez cette page dans Safari (iPhone) ou dans Chrome (Android) : la vidéo s&apos;affichera.</p>
      <button
        type="button"
        className={btn.primary}
        onClick={() => navigator.clipboard?.writeText(location.href).then(() => setCopied(true), () => {})}
      >
        {copied ? "Lien copié" : "Copier le lien de la page"}
      </button>
      {team && (
        <>
          <p className="text-sm text-muted">Déjà dans Safari ? Regardez dans Réglages → Confidentialité et sécurité → Mode Isolement : il peut bloquer la vidéo.</p>
          <p className="break-all text-xs text-muted">{navigator.userAgent}</p>
        </>
      )}
    </div>
  );
}
