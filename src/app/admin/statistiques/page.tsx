import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, ChevronLeft } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { members, overview, recentVisitors, type Top } from "@/lib/server/stats";
import { CLARITY_ID } from "@/lib/analytics-config";
import { duration } from "@/lib/duration";

export const metadata: Metadata = { title: "Statistiques" };

const TZ = "Asia/Jerusalem";
const dt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ });
const day = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const PERIODS = [
  { d: 1, label: "24 h" },
  { d: 7, label: "7 jours" },
  { d: 30, label: "30 jours" },
  { d: 90, label: "3 mois" },
  { d: 365, label: "1 an" },
];
const VIEWS = [
  { v: "apercu", label: "📊 Vue d'ensemble" },
  { v: "visiteurs", label: "👣 Derniers visiteurs" },
  { v: "inscrits", label: "👤 Inscrits" },
];
const ROLE: Record<string, string> = { eleve: "Élève", parent: "Parent", enseignant: "Enseignant", admin: "Admin" };

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "—");

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-[1.5rem] border border-line bg-white p-5 ${className}`}>
      <h2 className="text-lg font-extrabold">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Bars({ items, empty = "Pas encore de données." }: { items: Top[]; empty?: string }) {
  if (!items.length) return <p className="text-sm text-muted">{empty}</p>;
  const max = Math.max(...items.map((i) => i.n), 1);
  return (
    <ul className="space-y-1.5">
      {items.map((i) => (
        <li key={i.name + (i.extra ?? "")} className="relative overflow-hidden rounded-lg px-2 py-1 text-sm">
          <span className="absolute inset-y-0 left-0 rounded-lg bg-brand-100" style={{ width: `${(i.n / max) * 100}%` }} />
          <span className="relative flex justify-between gap-3">
            <span className="truncate font-semibold">
              {i.name}
              {i.extra && <span className="ml-1 font-normal text-muted">· {i.extra}</span>}
            </span>
            <span className="shrink-0 font-bold tabular-nums">{i.n}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ jours?: string; vue?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const days = PERIODS.find((p) => String(p.d) === sp.jours)?.d ?? 30;
  const view = VIEWS.find((v) => v.v === sp.vue)?.v ?? "apercu";
  const href = (o: { jours?: number; vue?: string }) => `/admin/statistiques?jours=${o.jours ?? days}&vue=${o.vue ?? view}`;

  return (
    <div className="container-page max-w-6xl py-12">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Administration
      </Link>
      <h1 className="mt-3 flex items-center gap-3 text-4xl font-extrabold">
        <BarChart3 className="h-9 w-9" /> Statistiques
      </h1>
      <p className="mt-2 text-sm text-muted">
        Qui vient sur e-team, d&apos;où, ce que les gens regardent et où ils s&apos;arrêtent. Vos propres visites (compte admin) ne sont pas comptées.
        Heures affichées : heure d&apos;Israël.
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <Link key={v.v} href={href({ vue: v.v })} className={`rounded-full px-4 py-2 text-sm font-bold ${view === v.v ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line hover:bg-slate-50"}`}>
            {v.label}
          </Link>
        ))}
        {CLARITY_ID ? (
          <a href={`https://clarity.microsoft.com/projects/view/${CLARITY_ID}/dashboard`} target="_blank" rel="noreferrer" className="rounded-full bg-sky-50 px-4 py-2 text-sm font-bold text-sky-700 hover:bg-sky-100">
            🎬 Voir les enregistrements (Clarity)
          </a>
        ) : null}
      </div>

      {view === "apercu" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <Link key={p.d} href={href({ jours: p.d })} className={`rounded-full px-3 py-1.5 text-xs font-bold ${days === p.d ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700 hover:bg-brand-100"}`}>
              {p.label}
            </Link>
          ))}
        </div>
      )}

      {view === "apercu" && <Overview days={days} />}
      {view === "visiteurs" && <Visitors />}
      {view === "inscrits" && <Members />}
    </div>
  );
}

async function Overview({ days }: { days: number }) {
  const s = await overview(days);
  const k = s.kpi;
  const tiles = [
    { label: "Visiteurs", value: k.visitors, sub: `dont ${k.newVisitors} nouveaux` },
    { label: "Visites", value: k.visits, sub: `${k.pageviews} pages vues` },
    { label: "Durée moyenne d'une visite", value: duration(k.avgSeconds), sub: `${Math.round(k.bounce * 100)} % partent après 1 page` },
    { label: "Nouveaux inscrits", value: k.signups, sub: k.visitors && k.signups <= k.visitors ? `${pct(k.signups, k.visitors)} des visiteurs` : "" },
    { label: "Cours réservés", value: k.bookings, sub: "" },
    { label: "Dons payés", value: k.donations, sub: "" },
  ];
  const maxDay = Math.max(...s.daily.map((d) => d.visitors), 1);

  return (
    <div className="mt-6 space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-[1.25rem] border border-line bg-white p-4">
            <p className="text-xs font-bold text-muted">{t.label}</p>
            <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">{t.value}</p>
            {t.sub && <p className="mt-0.5 text-xs text-muted">{t.sub}</p>}
          </div>
        ))}
      </div>

      <Card title="Visiteurs par jour">
        {s.daily.length ? (
          <div className="flex h-40 items-end gap-1 overflow-x-auto">
            {s.daily.map((d) => (
              <div key={d.d} className="group flex min-w-[14px] flex-1 flex-col items-center justify-end" title={`${day.format(new Date(d.d))} : ${d.visitors} visiteurs, ${d.visits} visites`}>
                <span className="mb-1 text-[10px] font-bold text-muted opacity-0 group-hover:opacity-100">{d.visitors}</span>
                <div className="w-full rounded-t bg-brand-500" style={{ height: `${Math.max((d.visitors / maxDay) * 120, 3)}px` }} />
                {s.daily.length <= 31 && <span className="mt-1 text-[9px] text-muted">{day.format(new Date(d.d)).replace(/\s.*$/, "")}</span>}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Pas encore de visites sur cette période.</p>
        )}
      </Card>

      <Card title="Où les gens s'arrêtent (entonnoirs)">
        <div className="grid gap-5 lg:grid-cols-2">
          {s.funnels.map((f) => (
            <div key={f.title}>
              <h3 className="font-bold">{f.title}</h3>
              <ol className="mt-2 space-y-1.5">
                {f.steps.map((st, i) => {
                  const first = f.steps[0].n || 1;
                  const prev = i ? f.steps[i - 1].n : st.n;
                  const lost = i && prev ? Math.round(((prev - st.n) / prev) * 100) : 0;
                  return (
                    <li key={st.label} className="relative overflow-hidden rounded-lg px-2 py-1.5 text-sm">
                      <span className="absolute inset-y-0 left-0 rounded-lg bg-gradient-to-r from-brand-200 to-pink-100" style={{ width: `${Math.max((st.n / first) * 100, 2)}%` }} />
                      <span className="relative flex justify-between gap-2">
                        <span className="font-semibold">
                          {i + 1}. {st.label}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          <b>{st.n}</b>
                          {i > 0 && lost > 0 && <span className="ml-2 text-xs font-bold text-rose-600">−{lost} %</span>}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Le chiffre rouge = la part des personnes perdues entre deux étapes. C&apos;est là qu&apos;il faut améliorer.</p>
      </Card>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Card title="D'où viennent les visiteurs">
          <Bars items={s.sources} />
        </Card>
        <Card title="Pays">
          <Bars items={s.countries} />
        </Card>
        <Card title="Villes">
          <Bars items={s.cities} />
        </Card>
        <Card title="Appareils">
          <Bars items={s.devices} />
        </Card>
        <Card title="Navigateurs">
          <Bars items={s.browsers} />
        </Card>
        <Card title="Actions importantes">
          <Bars items={s.actions} empty="Aucune inscription, réservation ou don sur cette période." />
        </Card>
      </div>

      <Card title="Pages les plus vues">
        {s.pages.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-2 pr-3">Page</th>
                  <th className="px-2 text-right">Vues</th>
                  <th className="px-2 text-right">Personnes</th>
                  <th className="px-2 text-right">Temps moyen</th>
                  <th className="px-2 text-right">Lue jusqu&apos;à</th>
                  <th className="px-2 text-right" title="Nombre de visites qui se sont terminées sur cette page">Quittent ici</th>
                </tr>
              </thead>
              <tbody>
                {s.pages.map((p) => (
                  <tr key={p.path} className="border-t border-line">
                    <td className="max-w-[320px] py-2 pr-3">
                      <p className="truncate font-semibold">{p.title?.replace(/ · e-team$/, "") || p.path}</p>
                      <p className="truncate text-xs text-muted">{p.path}</p>
                    </td>
                    <td className="px-2 text-right font-bold tabular-nums">{p.views}</td>
                    <td className="px-2 text-right tabular-nums">{p.people}</td>
                    <td className="px-2 text-right tabular-nums">{duration(p.avgSeconds)}</td>
                    <td className="px-2 text-right tabular-nums">{p.scroll == null ? "—" : `${p.scroll} %`}</td>
                    <td className="px-2 text-right tabular-nums">
                      {p.exits} <span className="text-xs text-muted">({pct(p.exits, p.views)})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">Pas encore de données.</p>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Ce que les gens recherchent (filtres choisis)">
          <Bars items={s.filters} empty="Aucun filtre utilisé sur cette période." />
        </Card>
        <Card title="Boutons les plus cliqués">
          <Bars items={s.clicks} />
        </Card>
      </div>
    </div>
  );
}

async function Visitors() {
  const rows = await recentVisitors(80);
  return (
    <Card title="Les 80 derniers visiteurs" className="mt-6">
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 pr-3">Qui</th>
                <th className="px-2">Dernier passage</th>
                <th className="px-2">Lieu</th>
                <th className="px-2">Appareil</th>
                <th className="px-2">Venu par</th>
                <th className="px-2 text-right">Visites</th>
                <th className="px-2 text-right">Pages</th>
                <th className="px-2">Parti sur</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => (
                <tr key={v.id} className="border-t border-line">
                  <td className="py-2 pr-3">
                    <Link href={`/admin/statistiques/fiche?v=${v.id}`} className="font-bold text-brand-700 hover:underline">
                      {v.first_name ? `${v.first_name} ${v.last_name}` : `Visiteur ${v.id.slice(0, 4).toUpperCase()}`}
                    </Link>
                    {v.role && <span className="ml-1 text-xs text-muted">({ROLE[v.role] ?? v.role})</span>}
                  </td>
                  <td className="whitespace-nowrap px-2">{dt.format(new Date(v.last_at))}</td>
                  <td className="px-2">{[v.city, v.country].filter(Boolean).join(", ") || "—"}</td>
                  <td className="whitespace-nowrap px-2">
                    {v.device} · {v.browser}
                  </td>
                  <td className="px-2">{v.first_source ?? "—"}</td>
                  <td className="px-2 text-right tabular-nums">{v.visits}</td>
                  <td className="px-2 text-right tabular-nums">{v.pageviews}</td>
                  <td className="max-w-[180px] truncate px-2 text-xs text-muted">{v.last_page ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted">Pas encore de visiteurs enregistrés.</p>
      )}
    </Card>
  );
}

async function Members() {
  const rows = await members(150);
  return (
    <Card title="Les inscrits (les plus récents d'abord)" className="mt-6">
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-2 pr-3">Nom</th>
                <th className="px-2">Profil</th>
                <th className="px-2">Inscrit le</th>
                <th className="px-2">Lieu</th>
                <th className="px-2">Venu par</th>
                <th className="px-2">Dernier passage</th>
                <th className="px-2 text-right">Pages vues</th>
                <th className="px-2 text-right">Cours</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className="border-t border-line">
                  <td className="py-2 pr-3">
                    <Link href={`/admin/statistiques/fiche?u=${u.id}`} className="font-bold text-brand-700 hover:underline">
                      {u.first_name} {u.last_name}
                    </Link>
                    <p className="text-xs text-muted">{u.email}</p>
                  </td>
                  <td className="px-2">{ROLE[u.role] ?? u.role}</td>
                  <td className="whitespace-nowrap px-2">{dt.format(new Date(u.created_at))}</td>
                  <td className="px-2">{u.place || "—"}</td>
                  <td className="px-2">{u.source ?? "—"}</td>
                  <td className="whitespace-nowrap px-2">{u.last_seen ? dt.format(new Date(u.last_seen)) : "—"}</td>
                  <td className="px-2 text-right tabular-nums">{u.pages ?? 0}</td>
                  <td className="px-2 text-right tabular-nums">{u.lessons}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted">Aucun inscrit pour l&apos;instant.</p>
      )}
      <p className="mt-3 text-xs text-muted">Les inscrits d&apos;avant la mise en place du suivi n&apos;ont pas encore de lieu ni de parcours : ils apparaîtront à leur prochaine visite.</p>
    </Card>
  );
}
