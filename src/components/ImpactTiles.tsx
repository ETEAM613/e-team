import { BookOpen, HeartHandshake } from "lucide-react";
import type { Figure } from "@/lib/server/figures";

/** Chiffres mis en valeur : heures étudiées, élèves en attente de parrainage, puis deux repères pour donner. */
export default function ImpactTiles({ figures }: { figures: Figure[] }) {
  const big = figures.filter((f) => f.big);
  return (
    <div className="grid grid-cols-2 gap-4">
      {big.map((f) => {
        const people = /élève/.test(f.l) && !/%/.test(f.v);
        const Icon = people ? HeartHandshake : BookOpen;
        return (
          <div
            key={f.l}
            className={`relative col-span-2 flex items-center gap-5 overflow-hidden rounded-[2rem] bg-gradient-to-br p-7 text-white shadow-xl sm:p-8 ${
              people ? "from-pink-500 via-rose-500 to-orange-400 shadow-rose-500/20" : "from-brand-500 to-indigo-800 shadow-brand-500/20"
            }`}
          >
            <div className="absolute -right-12 -top-16 h-48 w-48 rounded-full bg-white/15 blur-2xl" aria-hidden />
            <span className="relative grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <Icon className="h-8 w-8" />
            </span>
            <p className="relative">
              <span className="block font-display text-5xl font-extrabold leading-none sm:text-6xl">{f.v}</span>
              <span className="mt-2 block text-lg font-bold">{f.l}</span>
            </p>
          </div>
        );
      })}
      {figures.filter((f) => !f.big).map((f, i) => (
        <div key={f.l} className={`rounded-3xl bg-gradient-to-br p-5 sm:p-6 ${i === 0 ? "from-amber-200 to-orange-300 text-ink" : "from-teal-600 to-sky-700 text-white"}`}>
          <p className="font-display text-3xl font-extrabold">{f.v}</p>
          <p className="mt-1 text-sm font-semibold">{f.l}</p>
        </div>
      ))}
    </div>
  );
}
