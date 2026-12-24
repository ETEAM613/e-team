import Link from "next/link";
import type { ReactNode } from "react";
import type { Tone } from "@/lib/server/admin";

// Briques communes à toutes les pages de l'administration.

export function PageTitle({ title, text, children }: { title: ReactNode; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
        {text && <p className="mt-2 max-w-2xl text-muted">{text}</p>}
      </div>
      {children}
    </div>
  );
}

export function Panel({ title, text, id, children }: { title?: ReactNode; text?: ReactNode; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-6 scroll-mt-24 rounded-3xl border border-line bg-white p-5 sm:p-7">
      {title && <h2 className="text-xl font-extrabold">{title}</h2>}
      {text && <p className="mt-1 text-sm text-muted">{text}</p>}
      <div className={title ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="rounded-2xl bg-surface p-5 text-center text-muted">{children}</p>;

const TONES: Record<Tone, string> = {
  green: "bg-emerald-100 text-emerald-800",
  violet: "bg-brand-100 text-brand-800",
  amber: "bg-amber-100 text-amber-900",
  rose: "bg-rose-100 text-rose-800",
  grey: "bg-slate-100 text-slate-700",
  blue: "bg-sky-100 text-sky-800",
};
export const Badge = ({ tone, children }: { tone: Tone; children: ReactNode }) => <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${TONES[tone]}`}>{children}</span>;

/** Onglets : ce sont de simples liens, on peut donc revenir en arrière. */
export function Tabs({ tabs, current }: { tabs: { id: string; label: string; href: string; n?: number }[]; current: string }) {
  return (
    <div className="mt-6 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <Link key={t.id} href={t.href} aria-current={t.id === current ? "true" : undefined} className={`inline-flex min-h-10 items-center rounded-full px-4 py-2 text-sm font-bold ${t.id === current ? "bg-ink text-white" : "border border-line bg-white hover:border-ink"}`}>
          {t.label}
          {t.n !== undefined && <span className={`ml-2 ${t.id === current ? "text-white/75" : "text-muted"}`}>{t.n}</span>}
        </Link>
      ))}
    </div>
  );
}

const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });
export const shortDay = (d: Date | string | null) => (d ? day.format(new Date(d)) : "—");

export function ago(d: Date | null, now: number) {
  if (!d) return "jamais vu";
  const min = Math.max(0, Math.round((now - new Date(d).getTime()) / 60000));
  if (min < 3) return "en ligne";
  if (min < 60) return `il y a ${min} min`;
  if (min < 1440) return `il y a ${Math.round(min / 60)} h`;
  return min < 43200 ? `il y a ${Math.round(min / 1440)} j` : shortDay(d);
}

export const smallBtn = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold";
