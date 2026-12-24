import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, CircleCheck, Search } from "lucide-react";
import { btn, input } from "@/components/ui";
import { adminTodo, listPeople, situationOf } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { nowMs } from "@/lib/server/clock";
import { query } from "@/lib/server/db";
import { lessonsWhere } from "@/lib/server/lessons";
import LessonList from "./LessonList";
import { Badge, PageTitle, Panel, shortDay } from "./ui";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminPage() {
  const admin = await requireAdmin();
  const [todo, people, next, [n]] = await Promise.all([
    adminTodo(),
    listPeople("tous", "", 1),
    lessonsWhere("l.status = 'booked' AND l.starts_at + INTERVAL l.duration_min MINUTE > UTC_TIMESTAMP()", [], "l.starts_at", 6),
    query<{ online: number; week: number }>(
      `SELECT (SELECT COUNT(*) FROM teacher_profiles WHERE status = 'approved') AS online,
              (SELECT COUNT(*) FROM lessons WHERE status = 'booked' AND starts_at BETWEEN UTC_TIMESTAMP() AND UTC_TIMESTAMP() + INTERVAL 7 DAY) AS week`,
    ),
  ]);
  const s = (k: number) => (k > 1 ? "s" : "");
  const list = [
    { n: todo.waiting, href: "/admin/parrainage", label: `personne${s(todo.waiting)} demande${todo.waiting > 1 ? "nt" : ""} à être parrainée${s(todo.waiting)}` },
    { n: todo.teachers, href: "/admin/enseignants", label: `profil${s(todo.teachers)} d'enseignant à vérifier` },
    { n: todo.lives, href: "/admin/direct", label: `cours en direct à valider` },
    { n: todo.reports, href: "/admin/signalements", label: `signalement${s(todo.reports)} à traiter` },
    { n: todo.chats, href: "/admin/messagerie", label: `réponse${s(todo.chats)} dans la messagerie` },
    { n: todo.contacts, href: "/admin/messages", label: `message${s(todo.contacts)} de la page Contact sans réponse` },
    { n: todo.failed, href: "/admin/paiements", label: `prélèvement${s(todo.failed)} échoué${s(todo.failed)}` },
    { n: todo.confirm, href: "/admin/cours?vue=confirmer", label: `cours passé${s(todo.confirm)} à confirmer` },
  ].filter((x) => x.n > 0);
  const c = people.counts;
  const figures = [
    { v: c.eleves, l: "élèves", href: "/admin/personnes?filtre=eleves" },
    { v: c.paient, l: "paient", href: "/admin/personnes?filtre=paient" },
    { v: c.gratuits, l: "gratuits", href: "/admin/personnes?filtre=gratuits" },
    { v: n.online, l: "enseignants en ligne", href: "/admin/enseignants" },
    { v: n.week, l: "cours dans les 7 jours", href: "/admin/cours" },
  ];
  return (
    <>
      <PageTitle title={`Bonjour ${admin.firstName}`} />
      <form action="/admin/personnes" role="search" className="mt-6 flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Chercher une personne</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
          <input name="q" type="search" placeholder="Chercher une personne : nom, e-mail, téléphone" className={`${input} !pl-12`} />
        </label>
        <button className={btn.dark}>Chercher</button>
      </form>

      <h2 className="mt-8 text-xl font-extrabold">À traiter</h2>
      {list.length === 0 ? (
        <p className="mt-3 flex items-center gap-2 rounded-3xl bg-emerald-50 p-5 font-bold text-emerald-900"><CircleCheck className="h-5 w-5" /> Tout est à jour.</p>
      ) : (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {list.map((x) => (
            <li key={x.href}>
              <Link href={x.href} className="flex items-center gap-4 rounded-3xl bg-amber-100 p-5 text-amber-950 transition hover:bg-amber-200">
                <span className="font-display text-3xl font-extrabold">{x.n}</span>
                <span className="flex-1 font-semibold leading-tight">{x.label}</span>
                <ChevronRight className="h-5 w-5" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {figures.map((f) => (
          <Link key={f.l} href={f.href} className="flex flex-col-reverse justify-end rounded-3xl border border-line bg-white p-5 hover:border-ink">
            <dt className="text-sm text-muted">{f.l}</dt>
            <dd className="font-display text-3xl font-extrabold">{Number(f.v)}</dd>
          </Link>
        ))}
      </dl>

      <Panel title="Prochains cours">
        <LessonList lessons={next} now={nowMs()} empty="Aucun cours à venir." />
        {next.length > 0 && <Link href="/admin/cours" className="mt-3 inline-block font-bold text-brand-700 hover:underline">Voir tous les cours</Link>}
      </Panel>
      <Panel title="Derniers inscrits">
        <ul className="divide-y divide-line">
          {people.rows.slice(0, 6).map((u) => {
            const x = situationOf(u);
            return (
              <li key={u.id}>
                <Link href={`/admin/personnes/${u.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:underline">
                  <span className="min-w-40 flex-1 font-bold">{u.first_name} {u.last_name}</span>
                  <Badge tone={x.tone}>{x.label}</Badge>
                  <span className="text-sm text-muted">{shortDay(u.created_at)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link href="/admin/personnes" className="mt-3 inline-block font-bold text-brand-700 hover:underline">Voir tout le monde</Link>
      </Panel>
    </>
  );
}
