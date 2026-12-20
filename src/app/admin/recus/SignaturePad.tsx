"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { adminSaveSignature } from "@/app/actions/receipts";
import { btn } from "@/components/ui";

// Cadre de signature (souris, doigt ou stylet), comme dans le générateur de CERFA.
// L'image est recadrée autour du tracé, fond transparent.

export default function SignaturePad({ current }: { current: string | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef({ drawing: false, empty: true, last: { x: 0, y: 0 }, ratio: 2 });
  const [preview, setPreview] = useState<string | null>(current);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function reset() {
    const c = canvas.current!;
    const ratio = Math.max(window.devicePixelRatio || 1, 2);
    state.current.ratio = ratio;
    c.width = Math.round((c.clientWidth || 600) * ratio);
    c.height = Math.round((c.clientHeight || 200) * ratio);
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#14213d";
    ctx.fillStyle = "#14213d";
    ctx.lineWidth = 2.6;
    state.current.empty = true;
  }

  useEffect(() => {
    reset();
  }, []);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  function toPng(): string | null {
    const c = canvas.current!;
    if (state.current.empty) return null;
    const ctx = c.getContext("2d")!;
    const { width, height } = c;
    const data = ctx.getImageData(0, 0, width, height).data;
    let minX = width, minY = height, maxX = -1, maxY = -1;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        if (data[(y * width + x) * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
    if (maxX < 0) return null;
    const pad = Math.round(8 * state.current.ratio);
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(width - 1, maxX + pad);
    maxY = Math.min(height - 1, maxY + pad);
    const out = document.createElement("canvas");
    // Taille raisonnable (le PDF affiche la signature sur 200 × 75 points au maximum)
    const scale = Math.min(1, 900 / (maxX - minX + 1));
    out.width = Math.round((maxX - minX + 1) * scale);
    out.height = Math.round((maxY - minY + 1) * scale);
    out.getContext("2d")!.drawImage(c, minX, minY, maxX - minX + 1, maxY - minY + 1, 0, 0, out.width, out.height);
    return out.toDataURL("image/png");
  }

  /** Photo d'une signature sur papier blanc : le blanc devient transparent. */
  async function fromPhoto(file: File) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const r = Math.min(1, 900 / img.naturalWidth, 350 / img.naturalHeight);
      const w = Math.max(1, Math.round(img.naturalWidth * r));
      const h = Math.max(1, Math.round(img.naturalHeight * r));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h);
      const p = d.data;
      for (let i = 0; i < p.length; i += 4) {
        const lum = (p[i] + p[i + 1] + p[i + 2]) / 3;
        if (lum > 215) p[i + 3] = 0;
        else if (lum > 160) p[i + 3] = Math.round((p[i + 3] * (215 - lum)) / 55);
      }
      ctx.putImageData(d, 0, 0);
      save(c.toDataURL("image/png"));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function save(png: string | null) {
    if (!png) {
      setMessage("Signez d'abord dans le cadre.");
      return;
    }
    start(async () => {
      const res = await adminSaveSignature(png);
      if (!res.ok) setMessage(res.error ?? "Erreur.");
      else {
        setPreview(png);
        reset();
        setMessage(`Signature enregistrée.${res.issued ? ` ${res.issued} reçu(s) en attente envoyé(s).` : ""}`);
      }
    });
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-bold">Signature actuelle</p>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Signature" className="mt-2 h-20 rounded-xl bg-white p-2 ring-1 ring-line" />
        ) : (
          <p className="mt-1 text-sm font-bold text-rose-600">Aucune signature : les reçus attendent votre signature avant de partir.</p>
        )}
      </div>
      <div>
        <p className="text-sm font-bold">{preview ? "Changer la signature" : "Signez ici"} (souris, doigt ou stylet)</p>
        <canvas
          ref={canvas}
          className="mt-2 h-48 w-full max-w-xl touch-none rounded-2xl border-2 border-dashed border-line bg-white"
          onPointerDown={(e) => {
            e.preventDefault();
            canvas.current!.setPointerCapture(e.pointerId);
            const ctx = canvas.current!.getContext("2d")!;
            const p = pos(e);
            state.current.drawing = true;
            state.current.last = p;
            ctx.beginPath();
            ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, Math.PI * 2);
            ctx.fill();
            state.current.empty = false;
          }}
          onPointerMove={(e) => {
            if (!state.current.drawing) return;
            const ctx = canvas.current!.getContext("2d")!;
            const p = pos(e);
            const last = state.current.last;
            const mid = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
            ctx.beginPath();
            ctx.moveTo(last.x, last.y);
            ctx.quadraticCurveTo(last.x, last.y, mid.x, mid.y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            state.current.last = p;
          }}
          onPointerUp={() => (state.current.drawing = false)}
          onPointerCancel={() => (state.current.drawing = false)}
          onPointerLeave={() => (state.current.drawing = false)}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" disabled={pending} onClick={() => save(toPng())} className={btn.primary}>
            {pending ? "Enregistrement…" : "Utiliser cette signature"}
          </button>
          <button type="button" onClick={reset} className={btn.outline}>
            Effacer
          </button>
          <label className={`${btn.outline} cursor-pointer`}>
            Ou une photo de la signature
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && fromPhoto(e.target.files[0])} />
          </label>
        </div>
        {message && <p className="mt-2 text-sm font-bold text-emerald-700">{message}</p>}
      </div>
    </div>
  );
}
