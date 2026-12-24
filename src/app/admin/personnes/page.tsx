import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { listPeople, PAGE_SIZE, PEOPLE_FILTERS, situationOf } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { nowMs } from "@/lib/server/clock";
import { btn, input } from "@/components/ui";
import QuickPlan from "../QuickPlan";
import { ago, Badge, Empty, PageTitle, shortDay, smallBtn, Tabs } from "../ui";

export const metadata: Metadata = { title: "Personnes" };

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ filtre?: string; q?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const page = Math.max(1, Math.min(10_000, Math.floor(Number(sp.page)) || 1));
  const { rows, counts, filter, total } = await listPeople(String(sp.filtre ?? "tous"), q, page);
  const now = nowMs();
  const href = (o: { filtre?: string; page?: number }) => {
    const p = new URLSearchParams({ filtre: o.filtre ?? filter });
    if (q) p.set("q", q);
    if (o.page && o.page > 1) p.set("page", String(o.page));
    return `/admin/personnes?${p}`;
  };
  return (
    <>
      <PageTitle title="Personnes" text="Appuyez sur une personne pour ouvrir sa fiche et tout régler : cours offerts, paiements, réservations, message." />
      <form className="mt-6 flex gap-2" role="search">
        <input type="hidden" name="filtre" value={filter} />
        <label className="relative flex-1">
          <span className="sr-only">Chercher une personne</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
          <input name="q" type="search" defaultValue={q} placeholder="Nom, e-mail, téléphone ou ville" className={`${input} !pl-12`} />
        </label>
        <button className={btn.dark}>Chercher</button>
      </form>
      <Tabs current={filter} tabs={PEOPLE_FILTERS.map((f) => ({ id: f.id, label: f.label, href: href({ filtre: f.id }), n: Number(counts[f.id]) }))} />
      <div className="mt-5 overflow-hidden rounded-3xl border border-line bg-white">
        {rows.length === 0 && <div className="p-5"><Empty>Personne ne correspond.</Empty></div>}
        <ul className="divide-y divide-line">
          {rows.map((u) => {
            const s = situationOf(u);
            return (
              <li key={u.id}>
                <Link href={`/admin/personnes/${u.id}`} className="flex items-center gap-4 px-4 py-4 hover:bg-surface sm:px-6">
                  <span aria-hidden className={`hidden h-11 w-11 shrink-0 place-items-center rounded-2xl font-extrabold text-white sm:grid ${u.gender === "homme" ? "bg-brand-600" : "bg-pink-600"}`}>{u.first_name[0]?.toUpperCase()}</span>
                  <span className="grid min-w-0 flex-1 gap-x-4 gap-y-1.5 md:grid-cols-[1.2fr_1.3fr_auto] md:items-center">
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{u.first_name} {u.last_name}</span>
                      <span className="block truncate text-sm text-muted">{u.email}{u.phone ? ` · ${u.phone}` : ""}</span>
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      <Badge tone={s.tone}>{s.label}</Badge>
                      {u.status === "suspended" && <Badge tone="rose">Suspendu</Badge>}
                      {!!u.is_test && <Badge tone="grey">Compte d&apos;essai</Badge>}
                    </span>
                    <span className="text-sm text-muted md:text-right">
                      {u.lessons} cours · {ago(u.last_seen_at, now)}
                      <span className="hidden md:block">Inscrit le {shortDay(u.created_at)}</span>
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
                </Link>
                {u.role !== "admin" && (
                  <div className="flex flex-wrap items-center gap-2 px-4 pb-4 sm:pl-[5.25rem]">
                    {u.role === "eleve" && <QuickPlan userId={u.id} name={u.first_name} />}
                    <Link href={`/admin/messagerie/${u.id}`} className={`${smallBtn} border border-line hover:border-ink`}>Écrire</Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      {total > PAGE_SIZE && (
        <div className="mt-5 flex items-center justify-between text-sm font-bold">
          {page > 1 ? <Link href={href({ page: page - 1 })} className="hover:underline">Page précédente</Link> : <span />}
          <span className="text-muted">Page {page} sur {Math.ceil(total / PAGE_SIZE)}</span>
          {page * PAGE_SIZE < total ? <Link href={href({ page: page + 1 })} className="hover:underline">Page suivante</Link> : <span />}
        </div>
      )}
    </>
  );
}
