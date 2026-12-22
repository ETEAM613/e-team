"use client";

import { useMemo, useState } from "react";
import { SlidersHorizontal, Zap } from "lucide-react";
import { LANGUAGES, MOMENTS, type Gender, type Teacher } from "@/lib/data";
import { getSubject, type SubjectAudience, type SubjectFilter } from "@/lib/subjects";
import { byAvailability, DAYS, filterTeachers, LEVELS } from "@/lib/teacher-filters";
import SubjectFilterSelect from "@/components/SubjectFilterSelect";
import TeacherCard from "@/components/TeacherCard";
import { input } from "@/components/ui";

const SORTS = [
  { value: "pertinence", label: "Les plus disponibles" },
  { value: "nom", label: "Ordre alphabétique" },
];

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function TeacherSearch({
  teachers,
  gender,
  initialSubject,
}: {
  teachers: Teacher[];
  gender: Gender | null;
  initialSubject: string;
}) {
  const [subject, setSubject] = useState<SubjectFilter | null>(getSubject(initialSubject) ? { subject: initialSubject, sel: {} } : null);
  const [level, setLevel] = useState("");
  const [moments, setMoments] = useState<string[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const [language, setLanguage] = useState("");
  const [nowOnly, setNowOnly] = useState(false);
  const [sort, setSort] = useState("pertinence");

  const results = useMemo(() => {
    // La liste reçue est déjà triée par le serveur (hommes par défaut, sinon le genre du compte).
    const list = filterTeachers(teachers, { subject, level, days, moments, language, sos: nowOnly });
    const sorted = [...list];
    const bare = (n: string) => n.replace(/^Rav\s+/i, "");
    if (sort === "nom") sorted.sort((a, b) => bare(a.name).localeCompare(bare(b.name), "fr"));
    else sorted.sort(byAvailability);
    return sorted;
  }, [teachers, subject, level, moments, days, language, nowOnly, sort]);

  const reset = () => {
    setSubject(null);
    setLevel("");
    setMoments([]);
    setDays([]);
    setLanguage("");
    setNowOnly(false);
  };

  const selectCls = `${input} !py-2.5 font-semibold`;
  // Liste de matières selon le compte (site de base = hommes)
  const catalogs: SubjectAudience[] = [gender ?? "homme", "enfant"];

  return (
    <>
      {/* Filtres */}
      <div className="z-30 rounded-3xl border border-line bg-white/90 p-4 backdrop-blur-xl sm:px-5 lg:sticky lg:top-[72px]">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <SubjectFilterSelect catalogs={catalogs} value={subject} onChange={setSubject} />
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-muted">Niveau</span>
            <select className={selectCls} value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">Tous</option>
              {LEVELS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-muted">Langue</span>
            <select className={selectCls} value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="">Toutes</option>
              {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
        </div>
        {/* Disponibilités : plusieurs jours et plusieurs moments possibles */}
        <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_auto]">
          <div>
            <span className="mb-1 block text-xs font-bold text-muted">Mes jours (plusieurs choix possibles)</span>
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  aria-pressed={days.includes(d.value)}
                  onClick={() => setDays((l) => toggle(l, d.value))}
                  className={`rounded-full border px-3 py-1.5 text-sm font-bold transition ${days.includes(d.value) ? "border-brand-500 bg-brand-500 text-white" : "border-line bg-white text-ink hover:border-brand-300"}`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="mb-1 block text-xs font-bold text-muted">Mes horaires (plusieurs choix possibles)</span>
            <div className="flex flex-wrap gap-1.5">
              {MOMENTS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  aria-pressed={moments.includes(m.value)}
                  onClick={() => setMoments((l) => toggle(l, m.value))}
                  className={`rounded-full border px-3 py-1.5 text-sm font-bold transition ${moments.includes(m.value) ? "border-brand-500 bg-brand-500 text-white" : "border-line bg-white text-ink hover:border-brand-300"}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setNowOnly((v) => !v)}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold transition ${
              nowOnly ? "bg-rose-500 text-white" : "bg-rose-50 text-rose-600 hover:bg-rose-100"
            }`}
          >
            <Zap className="h-4 w-4" /> Répond aux SOS
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="font-display text-lg font-extrabold">
          {results.length} enseignant{results.length > 1 ? "s" : ""}
        </p>
        <label className="flex items-center gap-2 text-sm">
          <SlidersHorizontal className="h-4 w-4" />
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-full border border-line bg-white px-3 py-1.5 font-semibold">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>

      <div className="mt-4 space-y-4">
        {results.map((t) => <TeacherCard key={t.id} teacher={t} />)}
        {results.length === 0 && (
          <div className="rounded-3xl border-2 border-dashed border-line bg-white p-12 text-center">
            <p className="text-lg font-bold">Aucun enseignant ne correspond à ces critères.</p>
            <button onClick={reset} className="mt-4 rounded-full bg-ink px-5 py-2.5 font-bold text-white">
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </div>

    </>
  );
}
