"use client";

import { useRef, useState } from "react";
import { Camera } from "lucide-react";

const SIZE = 480;

/** Réduit la photo choisie en carré 480×480 (JPEG) dans le navigateur avant l'envoi. */
async function toSquareJpeg(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function PhotoInput({ value, onChange, optional = false }: { value: string; onChange: (v: string) => void; optional?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");

  return (
    <div data-field="photo" className="flex flex-col gap-4 rounded-2xl bg-surface p-5 sm:flex-row sm:items-center">
      <input type="hidden" name="photo" value={value} />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="relative grid h-32 w-32 shrink-0 place-items-center overflow-hidden rounded-[28%] border-2 border-dashed border-brand-300 bg-white text-brand-600"
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="Votre photo" className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 text-xs font-bold">
            <Camera className="h-7 w-7" /> Ajouter
          </span>
        )}
      </button>
      <div className="text-sm">
        <p className="text-lg font-extrabold">
          Votre photo {optional ? <span className="text-sm font-semibold text-muted">(facultatif)</span> : <span className="text-rose-600">*</span>}
        </p>
        <p className="mt-1 text-muted">
          {optional
            ? "Visible uniquement par vos enseignants, pour qu'ils vous reconnaissent."
            : "Obligatoire. Visage bien visible et de face, fond neutre, tenue correcte. Pas de logo ni de photo de groupe."}
        </p>
        <button type="button" onClick={() => fileRef.current?.click()} className="mt-3 rounded-full bg-ink px-4 py-2 text-xs font-bold text-white">
          {value ? "Changer la photo" : "Choisir une photo"}
        </button>
        {error && <p className="mt-2 text-xs font-bold text-rose-600">{error}</p>}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          if (!file.type.startsWith("image/")) return setError("Ce fichier n'est pas une image.");
          try {
            setError("");
            onChange(await toSquareJpeg(file));
          } catch {
            setError("Impossible de lire cette image. Essayez une photo JPEG ou PNG.");
          }
        }}
      />
    </div>
  );
}
