"use client";

import { ArrowDown, BookOpen, CheckCircle2, Tablet } from "lucide-react";
import { FUND_ART, fundKind } from "@/lib/fund-art";

export type FundCard = { id: string; title: string; description: string };

export const isTablet = (title: string) => /tablette/i.test(title);

const COLORS = ["from-pink-500 via-rose-500 to-orange-400", "from-brand-500 via-brand-600 to-indigo-800", "from-teal-500 via-cyan-600 to-sky-700", "from-violet-500 via-purple-600 to-fuchsia-700"];

/** En haut de la page : une grande carte de couleur par cagnotte. */
export default function FundCards({ funds, selected, onSelect }: { funds: FundCard[]; selected: string; onSelect: (id: string) => void }) {
  return (
    <div className={`grid gap-5 ${funds.length > 1 ? "md:grid-cols-2" : ""}`}>
      {funds.map((f, i) => {
        const Icon = isTablet(f.title) ? Tablet : BookOpen;
        const on = selected === f.id && funds.length > 1;
        return (
          <article
            key={f.id}
            className={`relative flex flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br p-7 text-white shadow-xl transition duration-300 hover:-translate-y-1 sm:p-9 ${COLORS[i % COLORS.length]} ${on ? "ring-4 ring-ink ring-offset-4" : ""}`}
          >
            <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/20 blur-3xl" aria-hidden />
            <Icon className="absolute -bottom-8 -right-6 h-44 w-44 text-white/10" aria-hidden />
            <div className="relative flex items-center justify-between gap-3">
              <span className="grid h-16 w-16 place-items-center rounded-2xl bg-white/20 ring-1 ring-white/30">
                <Icon className="h-8 w-8" />
              </span>
              {on && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-ink">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Votre choix
                </span>
              )}
            </div>
            <h2 className="relative mt-6 text-3xl font-extrabold sm:text-4xl">{f.title}</h2>
            <p className="relative mt-3 flex-1 text-lg leading-relaxed text-white/95">{f.description}</p>
            <button
              type="button"
              onClick={() => {
                onSelect(f.id);
                document.getElementById("mon-don")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="relative mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-4 text-lg font-bold text-ink shadow-lg transition hover:bg-white/90"
            >
              Soutenir cette cagnotte <ArrowDown className="h-5 w-5" />
            </button>
          </article>
        );
      })}
    </div>
  );
}

/** Dans le formulaire : à quoi servira le don. */
export function FundChoice({ funds, value, onChange }: { funds: FundCard[]; value: string; onChange: (id: string) => void }) {
  return (
    <fieldset className="mt-8">
      <legend className="font-bold">Mon don est pour</legend>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {funds.map((f, i) => {
          const on = value === f.id;
          return (
            <label key={f.id} className={`relative flex cursor-pointer flex-col items-center gap-2 rounded-2xl bg-gradient-to-br p-3 text-center font-bold text-white transition has-[:focus-visible]:outline-2 ${COLORS[i % COLORS.length]} ${on ? "ring-4 ring-ink ring-offset-2" : "opacity-70 hover:opacity-100"}`}>
              <input type="radio" name="fund" value={f.id} checked={on} onChange={() => onChange(f.id)} className="sr-only" />
              {/* Notre propre dessin, écrit dans le code */}
              <span aria-hidden className="block h-20 w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: FUND_ART[fundKind(f.title)] }} />
              <span className="leading-tight">{f.title}</span>
              {on && <CheckCircle2 className="absolute right-2.5 top-2.5 h-6 w-6 fill-white text-emerald-600" />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
