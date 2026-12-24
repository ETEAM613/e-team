"use client";

import { useActionState, useMemo, useState } from "react";
import { useAutoSave } from "./autosave";
import { Ban, CalendarDays, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { saveDayOverrides } from "@/app/actions/lessons";
import KeepForm from "@/components/KeepForm";
import FormError from "@/components/FormError";
import { btn } from "@/components/ui";
import { BANDS, weekdayOfKey } from "@/lib/time";

const WEEKDAYS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const hh = (h: number) => `${String(h).padStart(2, "0")}h`;
const dayLabel = (key: string) => {
  const [, m, d] = key.split("-").map(Number);
  return `${Number(d)} ${MONTHS[m - 1]}`;
};

/**
 * Calendrier daté sur 5 semaines : chaque jour part de la semaine type,
 * et l'enseignant peut ajouter / enlever des heures ou bloquer la journée.
 */
export default function CalendarEditor({
  weeks,
  today,
  template,
  overrides: initialOverrides,
  booked,
  holy,
  save = saveDayOverrides,
}: {
  weeks: string[][];
  today: string;
  template: string[];
  overrides: Record<string, number[]>;
  booked: Record<string, string>;
  holy: Record<string, string>;
  save?: typeof saveDayOverrides;
}) {
  const [week, setWeek] = useState(0);
  const [overrides, setOverrides] = useState<Record<string, number[] | null>>(initialOverrides);
  const [showNight, setShowNight] = useState(false);
  const [state, action, pending] = useActionState(save, undefined);
  const tpl = useMemo(() => new Set(template), [template]);

  const hoursFrom = (o: Record<string, number[] | null>, day: string): Set<number> => {
    const v = o[day];
    if (v) return new Set(v);
    const w = weekdayOfKey(day);
    return new Set(Array.from({ length: 24 }, (_, h) => h).filter((h) => tpl.has(`${w}-${h}`)));
  };
  const hoursOf = (day: string) => hoursFrom(overrides, day);

  // Si le jour redevient identique à la semaine type, on retire la modification
  const normalize = (day: string, hours: number[] | null) => {
    if (!hours) return null;
    const w = weekdayOfKey(day);
    const same = hours.length === [...tpl].filter((k) => k.startsWith(`${w}-`)).length && hours.every((h) => tpl.has(`${w}-${h}`));
    return same ? null : hours;
  };

  const setDay = (day: string, hours: number[] | null) => setOverrides((o) => ({ ...o, [day]: normalize(day, hours) }));

  // Calcul à partir de l'état le plus récent : chaque clic compte, même très rapide
  const toggle = (day: string, h: number) =>
    setOverrides((o) => {
      const set = hoursFrom(o, day);
      if (set.has(h)) set.delete(h);
      else set.add(h);
      return { ...o, [day]: normalize(day, [...set].sort((a, b) => a - b)) };
    });

  // Jours modifiés par rapport à ce qui est enregistré (se vide tout seul après l'enregistrement)
  const dirty = useMemo(() => {
    const out: Record<string, number[] | null> = {};
    for (const [day, hours] of Object.entries(overrides)) {
      const saved = initialOverrides[day] ?? null;
      if (JSON.stringify(hours ?? null) !== JSON.stringify(saved)) out[day] = hours ?? null;
    }
    return out;
  }, [overrides, initialOverrides]);

  // Chaque clic s'enregistre tout seul
  const todo = JSON.stringify(dirty);
  useAutoSave(todo, () => {
    if (todo === "{}") return;
    const data = new FormData();
    data.set("days", todo);
    action(data);
  });

  const days = weeks[week];
  const bands = BANDS.filter((b) => b.key !== "nuit" || showNight);
  const changed = Object.keys(dirty).length;

  return (
    <KeepForm action={action} className="space-y-4">
      <input type="hidden" name="days" value={JSON.stringify(dirty)} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" disabled={week === 0} onClick={() => setWeek((w) => w - 1)} className="grid h-9 w-9 place-items-center rounded-full border border-line disabled:opacity-30" aria-label="Semaine précédente">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="flex items-center gap-2 font-extrabold">
            <CalendarDays className="h-5 w-5 text-brand-500" /> Semaine du {dayLabel(days[0])} au {dayLabel(days[6])}
          </p>
          <button type="button" disabled={week === weeks.length - 1} onClick={() => setWeek((w) => w + 1)} className="grid h-9 w-9 place-items-center rounded-full border border-line disabled:opacity-30" aria-label="Semaine suivante">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-semibold text-muted">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-500" /> Disponible</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-brand-500" /> Cours réservé</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-surface ring-1 ring-line" /> Indisponible</span>
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-100" /> Chabbat / fête (bloqué)</span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-line">
        <table className="w-full min-w-[640px] border-collapse text-center text-sm">
          <thead>
            <tr className="bg-surface">
              <th className="w-16 px-2 py-2" />
              {days.map((d) => {
                const past = d < today;
                const modified = overrides[d] != null;
                const blocked = overrides[d]?.length === 0;
                return (
                  <th key={d} className={`px-1 py-2 align-top ${past ? "opacity-40" : ""}`}>
                    <span className="block text-xs font-bold uppercase text-muted">{WEEKDAYS[weekdayOfKey(d)]}</span>
                    <span className={`block font-extrabold ${d === today ? "text-brand-600" : ""}`}>{dayLabel(d)}</span>
                    {!past && (
                      <span className="mt-1 flex flex-col items-center gap-0.5">
                        {blocked ? (
                          <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">Bloqué</span>
                        ) : (
                          <button type="button" onClick={() => setDay(d, [])} className="flex items-center gap-0.5 text-[10px] font-bold text-rose-600 hover:underline">
                            <Ban className="h-3 w-3" /> Bloquer
                          </button>
                        )}
                        {modified && (
                          <button type="button" onClick={() => setDay(d, null)} className="flex items-center gap-0.5 text-[10px] font-bold text-brand-600 hover:underline">
                            <RotateCcw className="h-3 w-3" /> Semaine type
                          </button>
                        )}
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {bands.map((b) => (
              <BandRows key={b.key} band={b} days={days} today={today} hoursOf={hoursOf} booked={booked} holy={holy} toggle={toggle} />
            ))}
          </tbody>
        </table>
      </div>

      <button type="button" onClick={() => setShowNight((v) => !v)} className="text-sm font-bold text-brand-600 hover:underline">
        {showNight ? "Masquer la nuit (0h – 6h)" : "Afficher aussi la nuit (0h – 6h)"}
      </button>

      <FormError state={state} />
      <button disabled={pending || changed === 0} className={btn.primary}>
        {pending ? "Enregistrement…" : changed ? `Enregistrer (${changed} jour${changed > 1 ? "s" : ""} modifié${changed > 1 ? "s" : ""})` : "Tout est enregistré"}
      </button>
    </KeepForm>
  );
}

function BandRows({
  band,
  days,
  today,
  hoursOf,
  booked,
  holy,
  toggle,
}: {
  band: (typeof BANDS)[number];
  days: string[];
  today: string;
  hoursOf: (d: string) => Set<number>;
  booked: Record<string, string>;
  holy: Record<string, string>;
  toggle: (d: string, h: number) => void;
}) {
  const hours = Array.from({ length: band.to - band.from }, (_, i) => band.from + i);
  return (
    <>
      <tr className="border-t border-line bg-brand-50/50">
        <td colSpan={8} className="px-2 py-1 text-left text-xs font-extrabold text-brand-700">
          {band.label} · {hh(band.from)}–{hh(band.to % 24 || 24)}
        </td>
      </tr>
      {hours.map((h) => (
        <tr key={h}>
          <td className="px-2 py-0.5 text-left text-xs font-semibold text-muted">{hh(h)}</td>
          {days.map((d) => {
            const past = d < today;
            const lesson = booked[`${d}-${h}`];
            const sacred = holy[`${d}-${h}`];
            const on = hoursOf(d).has(h);
            return (
              <td key={d} className="px-1 py-0.5">
                {lesson ? (
                  <span className="block truncate rounded-md bg-brand-500 px-1 py-1.5 text-[10px] font-bold text-white" title={`Cours avec ${lesson}`}>
                    {lesson}
                  </span>
                ) : sacred ? (
                  <span className="block rounded-md bg-amber-100 px-1 py-1.5 text-[10px] font-bold text-amber-800" title={`${sacred} : réservations bloquées`}>
                    {sacred}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={past}
                    onClick={() => toggle(d, h)}
                    aria-pressed={on}
                    aria-label={`${d} ${hh(h)}`}
                    className={`h-7 w-full rounded-md transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      on ? "bg-emerald-500 hover:bg-emerald-600" : "bg-surface hover:bg-emerald-100"
                    }`}
                  />
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}
