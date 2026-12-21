"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { CalendarPlus, CheckCircle2, Clock, ShieldCheck, Users } from "lucide-react";
import Avatar from "@/components/Avatar";
import { btn } from "@/components/ui";
import type { LiveItem } from "@/lib/live-item";


const DAY_FMT = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const SHORT_FMT = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric" });
const TIME_FMT = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });

const subscribeNoop = () => () => {};
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const dayOffset = (iso: string, today: number) => {
  const d = new Date(iso);
  d.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today) / 86400000);
};

export default function LiveSchedule({ lives }: { lives: LiveItem[] }) {
  const today = useSyncExternalStore(subscribeNoop, startOfToday, () => null);
  const [day, setDay] = useState<number | "all">("all");

  const days = useMemo(() => {
    if (today === null) return [];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [today]);

  const sessions = today === null ? lives : lives.filter((s) => day === "all" || dayOffset(s.startsAt, today) === day);

  return (
    <>
      <p className="flex items-center gap-1.5 text-sm text-muted">
        <ShieldCheck className="h-4 w-4 text-teal-600" /> Chaque cours est proposé par un enseignant e-team et validé par l&apos;équipe avant publication
      </p>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
        <button
          onClick={() => setDay("all")}
          className={`shrink-0 rounded-2xl px-4 py-3 text-sm font-bold transition ${day === "all" ? "bg-ink text-white" : "bg-white ring-1 ring-line hover:ring-ink"}`}
        >
          Tout le programme
        </button>
        {days.map((d, i) => (
          <button
            key={i}
            onClick={() => setDay(i)}
            className={`shrink-0 rounded-2xl px-4 py-3 text-sm font-bold capitalize transition ${day === i ? "bg-teal-500 text-white" : "bg-white ring-1 ring-line hover:ring-ink"}`}
          >
            {i === 0 ? "Aujourd'hui" : SHORT_FMT.format(d)}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {sessions.map((s) => {
          const offset = today === null ? null : dayOffset(s.startsAt, today);
          const date = new Date(s.startsAt);
          return (
            <article key={s.id} className="flex flex-col rounded-[2rem] border border-line bg-white p-6 transition hover:border-teal-300 hover:shadow-xl hover:shadow-teal-500/10">
              <div className="flex items-center justify-between gap-3">
                <span suppressHydrationWarning className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold capitalize text-teal-700">
                  {offset === 0 && <span className="live-dot !h-1.5 !w-1.5" />}
                  {offset === 0 ? "Aujourd'hui" : offset === 1 ? "Demain" : DAY_FMT.format(date)}
                </span>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Gratuit</span>
              </div>
              <h2 className="mt-4 text-2xl font-extrabold">{s.title}</h2>
              <p className="mt-2 line-clamp-3 text-sm text-muted">{s.description}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-muted">
                <span suppressHydrationWarning className="flex items-center gap-1.5"><Clock className="h-4 w-4" /> {TIME_FMT.format(date)} · {s.durationMin} min</span>
                <span className="flex items-center gap-1.5"><Users className="h-4 w-4" /> {s.registered} inscrit{s.registered > 1 ? "s" : ""}</span>
              </div>
              <div className="mt-5 flex items-center gap-3">
                <Avatar name={s.teacherName} gradient={s.teacherGradient} size={44} photo={s.teacherPhoto} />
                <p className="font-bold">{s.teacherName}</p>
              </div>
              <Link href={`/direct/${s.id}`} className={`${s.iAmRegistered ? btn.outline : btn.dark} mt-6`}>
                {s.iAmRegistered ? (
                  <><CheckCircle2 className="h-5 w-5 text-emerald-500" /> Inscrit · voir le cours</>
                ) : (
                  <><CalendarPlus className="h-5 w-5" /> M&apos;inscrire gratuitement</>
                )}
              </Link>
            </article>
          );
        })}
        {sessions.length === 0 && (
          <div className="rounded-[2rem] border-2 border-dashed border-line bg-white p-12 text-center md:col-span-2">
            <p className="font-display text-xl font-extrabold text-ink">
              {lives.length ? "Aucun cours en direct ce jour-là." : "Le programme des cours en direct arrive bientôt."}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              {lives.length
                ? "Consultez les autres jours de la semaine ou réservez un cours particulier."
                : "En attendant les prochains cours de groupe, vous pouvez déjà réserver un cours particulier ou lancer un SOS."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {lives.length > 0 ? (
                <button onClick={() => setDay("all")} className={btn.dark}>Voir tout le programme</button>
              ) : (
                <>
                  <Link href="/enseignants" className={btn.primary}>Trouver un enseignant</Link>
                  <Link href="/sos" className={btn.outline}>Cours immédiat (SOS)</Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
