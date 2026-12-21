"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { CATALOG } from "@/lib/subjects";
import type { Gender } from "@/lib/data";

export default function HeroSearch({ gender }: { gender: Gender | null }) {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const isWoman = gender === "femme";
  const subjects = CATALOG[isWoman ? "femme" : "homme"].subjects.filter((s) => !s.id.endsWith("autre"));

  const quickLinks = isWoman
    ? [
        { label: "Lois de la femme", href: "/enseignants?matiere=f-lois-femme" },
        { label: "Paracha", href: "/enseignants?matiere=f-paracha" },
        { label: "Émouna", href: "/enseignants?matiere=f-emouna" },
        { label: "Enfants", href: "/enfants" },
      ]
    : [
        { label: "Guemara", href: "/enseignants?matiere=guemara" },
        { label: "Halakha", href: "/enseignants?matiere=halakha" },
        { label: "Paracha", href: "/enseignants?matiere=paracha" },
        { label: "Enfants", href: "/enfants" },
        ...(gender === "homme" ? [] : [{ label: "Espace Femmes", href: "/femmes" }]),
      ];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(subject ? `/enseignants?matiere=${encodeURIComponent(subject)}` : "/enseignants");
  };

  return (
    <div className="mt-8 max-w-xl">
      <form
        onSubmit={submit}
        className="flex flex-col gap-2 rounded-3xl bg-white/95 p-2 shadow-2xl shadow-black/25 ring-1 ring-white/40 backdrop-blur-md sm:flex-row sm:items-center sm:rounded-full"
      >
        <div className="relative flex flex-1 items-center">
          <Search className="pointer-events-none ml-3.5 h-5 w-5 shrink-0 text-brand-500" />
          <select
            aria-label="Choisir une matière à étudier"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full cursor-pointer appearance-none bg-transparent py-3 pl-3 pr-8 text-base font-semibold text-ink outline-none"
          >
            <option value="">Quelle matière voulez-vous étudier ?</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-brand-500 via-brand-600 to-fuchsia-600 px-6 py-3.5 text-base font-bold text-white shadow-lg shadow-brand-500/30 transition hover:brightness-110 sm:rounded-full"
        >
          Trouver <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-white/75">
        <span className="text-white/55">Populaire :</span>
        {quickLinks.map((q) => (
          <Link
            key={q.href}
            href={q.href}
            className="rounded-full bg-white/10 px-3 py-1 text-white/90 ring-1 ring-white/15 transition hover:bg-white/20"
          >
            {q.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
