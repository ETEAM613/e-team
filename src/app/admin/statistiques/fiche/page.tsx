import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Eye, Filter, MousePointerClick, Send, Star } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { personFile } from "@/lib/server/stats";
import { duration } from "@/lib/duration";

export const metadata: Metadata = { title: "Fiche visiteur" };

const TZ = "Asia/Jerusalem";
const dt = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ });
const hm = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: TZ });
const short = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: TZ });
const ROLE: Record<string, string> = { eleve: "Élève", parent: "Parent", enseignant: "Enseignant", admin: "Admin" };
const ID = /^[0-9a-f-]{36}$/i;

const ICON = {
  page: <Eye className="h-4 w-4 text-brand-600" />,
  click: <MousePointerClick className="h-4 w-4 text-sky-600" />,
  submit: <Send className="h-4 w-4 text-emerald-600" />,
  filter: <Filter className="h-4 w-4 text-amber-600" />,
  action: <Star className="h-4 w-4 text-pink-600" />,
} as Record<string, React.ReactNode>;

export default async function PersonPage({ searchParams }: { searchParams: Promise<{ v?: string; u?: string }> }) {
  await requireAdmin();
  const { v, u } = await searchParams;
  if (!(v && ID.test(v)) && !(u && ID.test(u))) notFound();
  const f = await personFile({ visitorId: v && ID.test(v) ? v : undefined, userId: u && ID.test(u) ? u : undefined });
  if (!f) notFound();
  const first = f.visitors[f.visitors.length - 1] as Record<string, unknown> | undefined;
  const last = f.visitors[0] as Record<string, unknown> | undefined;
  const name = f.user ? `${f.user.first_name} ${f.user.last_name}` : `Visiteur ${String(v).slice(0, 4).toUpperCase()}`;
  const byVisit = new Map<string, typeof f.events>();
  const loose: typeof f.events = [];
  for (const e of f.events) {
    if (e.visit_id) byVisit.set(e.visit_id, [...(byVisit.get(e.visit_id) ?? []), e]);
    else loose.push(e);
  }

  const info: [string, string][] = [
    ["Profil", f.user ? `${ROLE[f.user.role] ?? f.user.role} · ${f.user.gender === "femme" ? "Femme" : "Homme"}` : "Pas inscrit"],
    ...(f.user ? ([["E-mail", f.user.email], ["Inscrit le", short.format(new Date(f.user.created_at))]] as [string, string][]) : []),
    ["Lieu", [last?.city, last?.region, last?.country].filter(Boolean).join(", ") || "Inconnu"],
    ["Fuseau horaire", String(last?.timezone ?? f.user?.timezone ?? "—")],
    ["Appareil", last ? `${last.device} · ${last.os} · ${last.browser}` : "—"],
    ["Langue du navigateur", String(last?.lang ?? "—")],
    ["Venu la 1re fois par", first ? `${first.first_source ?? "—"}${first.first_landing ? ` (arrivé sur ${first.first_landing})` : ""}` : "—"],
    ["1re visite", first ? short.format(new Date(first.first_at as Date)) : "—"],
    ["Dernière visite", last ? short.format(new Date(last.last_at as Date)) : "—"],
    ["Visites / pages vues", `${f.visits.length} visite${f.visits.length > 1 ? "s" : ""} · ${f.visitors.reduce((s, x) => s + Number(x.pageviews ?? 0), 0)} pages`],
  ];

  return (
    <div className="container-page max-w-5xl py-12">
      <Link href="/admin/statistiques?vue=visiteurs" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Statistiques
      </Link>
      <h1 className="mt-3 text-4xl font-extrabold">{name}</h1>

      <section className="mt-6 grid gap-x-6 gap-y-2 rounded-[1.5rem] border border-line bg-white p-5 text-sm sm:grid-cols-2">
        {info.map(([k, val]) => (
          <p key={k}>
            <span className="text-muted">{k} : </span>
            <b>{val}</b>
          </p>
        ))}
      </section>

      {(f.lessons.length > 0 || f.donations.length > 0) && (
        <section className="mt-5 grid gap-5 md:grid-cols-2">
          <div className="rounded-[1.5rem] border border-line bg-white p-5">
            <h2 className="text-lg font-extrabold">Cours ({f.lessons.length})</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {f.lessons.map((l, i) => (
                <li key={i}>
                  {short.format(new Date(l.starts_at))} · {l.teacher}
                  {l.subject ? ` · ${l.subject}` : ""} {l.status === "cancelled" && <span className="text-rose-600">(annulé)</span>}
                </li>
              ))}
              {!f.lessons.length && <li className="text-muted">Aucun cours.</li>}
            </ul>
          </div>
          <div className="rounded-[1.5rem] border border-line bg-white p-5">
            <h2 className="text-lg font-extrabold">Dons et parrainages ({f.donations.length})</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {f.donations.map((d, i) => (
                <li key={i}>
                  {short.format(new Date(d.created_at))} · {(d.amount_cents / 100).toLocaleString("fr-FR")} {d.currency.toUpperCase()} ·{" "}
                  {d.status === "paid" ? <span className="text-emerald-700">payé</span> : d.status === "failed" ? <span className="text-rose-600">échoué</span> : <span className="text-amber-700">non terminé</span>}
                </li>
              ))}
              {!f.donations.length && <li className="text-muted">Aucun don.</li>}
            </ul>
          </div>
        </section>
      )}

      <h2 className="mt-8 text-2xl font-extrabold">Parcours, visite par visite</h2>
      <p className="mt-1 text-sm text-muted">Les plus récentes d&apos;abord. Heures d&apos;Israël.</p>
      <div className="mt-4 space-y-4">
        {f.visits.map((visit) => {
          const evs = [...(byVisit.get(visit.id) ?? [])].reverse();
          const secs = Math.round((new Date(visit.last_at).getTime() - new Date(visit.started_at).getTime()) / 1000);
          return (
            <details key={visit.id} open={f.visits.indexOf(visit) < 3} className="rounded-[1.5rem] border border-line bg-white p-5">
              <summary className="cursor-pointer">
                <span className="font-bold capitalize">{dt.format(new Date(visit.started_at))}</span>
                <span className="ml-2 text-sm text-muted">
                  · {visit.pageviews} page{visit.pageviews > 1 ? "s" : ""} · {duration(secs)} · venu par {visit.source ?? "—"}
                  {visit.campaign ? ` (${visit.campaign})` : ""} · {[visit.city, visit.country].filter(Boolean).join(", ") || "lieu inconnu"} · {visit.device}
                </span>
              </summary>
              <ol className="mt-3 space-y-1 border-l-2 border-brand-100 pl-4 text-sm">
                {evs.map((e, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-16 shrink-0 tabular-nums text-xs text-muted">{hm.format(new Date(e.at))}</span>
                    <span className="mt-0.5 shrink-0">{ICON[e.type]}</span>
                    <span className="min-w-0">
                      {e.type === "page" && (
                        <>
                          <b>{e.label?.replace(/ · e-team$/, "") || e.path}</b> <span className="text-xs text-muted">{e.path}</span>
                          {e.duration_ms != null && (
                            <span className="ml-1 text-xs text-muted">
                              — {duration(Math.round(e.duration_ms / 1000))}, lue à {e.scroll ?? 0} %
                            </span>
                          )}
                        </>
                      )}
                      {e.type === "click" && <>A cliqué sur « {e.label} »{e.value && e.value !== e.label ? <span className="text-xs text-muted"> → {e.value}</span> : null}</>}
                      {e.type === "submit" && <>A envoyé un formulaire : « {e.label} »</>}
                      {e.type === "filter" && (
                        <>
                          A choisi <b>{e.value}</b> <span className="text-xs text-muted">({e.label})</span>
                        </>
                      )}
                      {e.type === "action" && (
                        <b className="text-pink-700">
                          ★ {e.label}
                          {e.value ? ` — ${e.value}` : ""}
                        </b>
                      )}
                    </span>
                  </li>
                ))}
                {visit.exit_path && <li className="pt-1 text-xs font-bold text-rose-600">⏹ Parti après : {visit.exit_path}</li>}
              </ol>
            </details>
          );
        })}
        {!f.visits.length && <p className="text-sm text-muted">Aucune visite enregistrée depuis la mise en place du suivi.</p>}
        {loose.length > 0 && (
          <div className="rounded-[1.5rem] border border-line bg-white p-5 text-sm">
            <h3 className="font-bold">Autres actions</h3>
            <ul className="mt-2 space-y-1">
              {loose.map((e, i) => (
                <li key={i}>
                  {short.format(new Date(e.at))} · ★ {e.label}
                  {e.value ? ` — ${e.value}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
