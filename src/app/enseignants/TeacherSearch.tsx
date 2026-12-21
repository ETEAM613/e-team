"use client";

import { useMemo, useState } from "react";
import { SlidersHorizontal, Zap } from "lucide-react";
import { LANGUAGES, MOMENTS, type Gender, type Teacher } from "@/lib/data";
import { getSubject, matchesFilter, type SubjectAudience, type SubjectFilter } from "@/lib/subjects";
import SubjectFilterSelect from "@/components/SubjectFilterSelect";
import TeacherCard from "@/components/TeacherCard";
import { input } from "@/components/ui";

const SORTS = [
  { value: "pertinence", label: "Les plus disponibles" },
  { value: "nom", label: "Ordre alphabétique" },
];

const LEVELS = ["Débutant", "Intermédiaire", "Avancé"];

const DAYS = [
  { value: "0", label: "Dimanche" },
  { value: "1", label: "Lundi" },
  { value: "2", label: "Mardi" },
  { value: "3", label: "Mercredi" },
  { value: "4", label: "Jeudi" },
  { value: "5", label: "Vendredi" },
  { value: "6", label: "Samedi soir" },
];

/** L'enseignant est-il ouvert ce jour-là et/ou à ce moment (matin, après-midi, soir) ? */
function openOn(t: Teacher, day: string, moment: string) {
  if (!day && !moment) return true;
  // Profil de démonstration sans calendrier : on se fie aux moments déclarés
  if (!t.openSlots) return !moment || t.available.includes(moment as never);
  return t.openSlots.some((k) => {
    const [d, m] = k.split("-");
    return (!day || d === day) && (!moment || m === moment || (moment === "apres-midi" && k.endsWith("apres-midi")));
  });
}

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
  const [moment, setMoment] = useState("");
  const [day, setDay] = useState("");
  const [language, setLanguage] = useState("");
  const [nowOnly, setNowOnly] = useState(false);
  const [sort, setSort] = useState("pertinence");

  const results = useMemo(() => {
    // La liste reçue est déjà triée par le serveur (hommes par défaut, sinon le genre du compte).
    const list = teachers.filter(
      (t) =>
        matchesFilter(t.subjects, subject) &&
        (!level || t.levels.includes(level)) &&
        openOn(t, day, moment) &&
        (!language || t.languages.includes(language)) &&
        (!nowOnly || t.availableNow),
    );
    const sorted = [...list];
    const bare = (n: string) => n.replace(/^Rav\s+/i, "");
    if (sort === "nom") sorted.sort((a, b) => bare(a.name).localeCompare(bare(b.name), "fr"));
    else sorted.sort((a, b) => (b.openSlots?.length ?? 0) - (a.openSlots?.length ?? 0));
    return sorted;
  }, [teachers, subject, level, moment, day, language, nowOnly, sort]);

  const reset = () => {
    setSubject(null);
    setLevel("");
    setMoment("");
    setDay("");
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
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SubjectFilterSelect catalogs={catalogs} value={subject} onChange={setSubject} />
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-muted">Niveau</span>
            <select className={selectCls} value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">Tous</option>
              {LEVELS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-muted">Jour</span>
            <select className={selectCls} value={day} onChange={(e) => setDay(e.target.value)}>
              <option value="">Peu importe</option>
              {DAYS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-bold text-muted">Horaires</span>
            <select className={selectCls} value={moment} onChange={(e) => setMoment(e.target.value)}>
              <option value="">Peu importe</option>
              {MOMENTS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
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

      <p className="mt-8 text-center text-xs text-muted">
        Profils de démonstration — ils seront remplacés par les vrais enseignants vérifiés.
      </p>
    </>
  );
}
