import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatHours, money, sponsorAmount, tierOf, type Currency, type Engagement } from "@/lib/engagement";
import { readRequest, situationOf } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { nowMs } from "@/lib/server/clock";
import { query } from "@/lib/server/db";
import { engagementOf, monthBounds, planFigures } from "@/lib/server/engagement";
import { migrate } from "@/lib/server/migrate";
import { PLAN_COLUMNS, type PlanRow } from "@/lib/server/plan";
import QuickPlan from "../QuickPlan";
import { Badge, Empty, PageTitle, Panel, shortDay, smallBtn, Tabs } from "../ui";

export const metadata: Metadata = { title: "Parrainage" };

type U = PlanRow & { id: string; first_name: string; last_name: string; email: string; role: string; status: string; engagement: Engagement; sponsor_tier: number | null; card_label: string | null; currency: Currency; timezone: string; sponsor_request: string | null; engagement_at: Date | null };

export default async function SponsorshipAdminPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  await requireAdmin();
  await migrate();
  const all = await query<U>(
    `SELECT id, first_name, last_name, email, role, status, engagement, sponsor_tier, card_label, currency, timezone, sponsor_request, engagement_at, ${PLAN_COLUMNS}
       FROM users WHERE role = 'eleve' AND deleted_at IS NULL ORDER BY engagement_at DESC, first_name`,
  );
  const by = { attente: all.filter((u) => u.engagement === "waiting"), gratuits: all.filter((u) => u.engagement === "sponsored"), paient: all.filter((u) => u.engagement === "sponsor"), rien: all.filter((u) => u.engagement === "none") };
  const asked = (await searchParams).vue;
  const vue = asked === "gratuits" || asked === "paient" || asked === "rien" ? asked : "attente";
  return (
    <>
      <PageTitle title="Parrainage" text="Mettez chaque élève dans la liste que vous voulez, même s'il n'a rien demandé. Pour tous les réglages, ouvrez sa fiche." />
      <Tabs current={vue} tabs={[
        { id: "attente", label: "En attente", href: "/admin/parrainage", n: by.attente.length },
        { id: "gratuits", label: "Étudient gratuitement", href: "/admin/parrainage?vue=gratuits", n: by.gratuits.length },
        { id: "paient", label: "Paient", href: "/admin/parrainage?vue=paient", n: by.paient.length },
        { id: "rien", label: "N'ont rien choisi", href: "/admin/parrainage?vue=rien", n: by.rien.length },
      ]} />
      {vue === "attente" && <Waiting users={by.attente} />}
      {vue === "gratuits" && <Free users={by.gratuits} />}
      {vue === "paient" && <Paying users={by.paient} />}
      {vue === "rien" && <Nothing users={by.rien} />}
    </>
  );
}

function Waiting({ users }: { users: U[] }) {
  if (!users.length) return <Panel><Empty>Aucune demande en attente.</Empty></Panel>;
  return users.map((u) => {
    const r = readRequest(u.sponsor_request);
    return (
      <Panel key={u.id} title={`${u.first_name} ${u.last_name}`} text={`${r?.situation ?? "Ajouté par l'équipe"}${r?.phone ? ` · ${r.phone}` : ""} · depuis le ${shortDay(u.engagement_at)}`}>
        {r && <p className="whitespace-pre-line rounded-2xl bg-surface p-4">« {r.message} »</p>}
        <Link href={`/admin/personnes/${u.id}`} className="mt-4 inline-flex min-h-11 items-center gap-1 rounded-full bg-ink px-5 font-bold text-white">Régler ses cours <ChevronRight className="h-4 w-4" /></Link>
        <Link href={`/admin/messagerie/${u.id}`} className={`${smallBtn} ml-2 border border-line hover:border-ink`}>Lui écrire</Link>
        <div className="mt-3"><QuickPlan userId={u.id} name={u.first_name} /></div>
      </Panel>
    );
  });
}

function Nothing({ users }: { users: U[] }) {
  return (
    <Panel>
      {users.length === 0 && <Empty>Tous les élèves ont une situation.</Empty>}
      <ul className="divide-y divide-line">
        {users.map((u) => (
          <li key={u.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
            <Link href={`/admin/personnes/${u.id}`} className="min-w-48 flex-1 font-bold hover:underline">{u.first_name} {u.last_name}<span className="block text-sm font-normal text-muted">{u.email}</span></Link>
            <QuickPlan userId={u.id} name={u.first_name} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

async function Free({ users }: { users: U[] }) {
  const rows = await Promise.all(users.map(async (u) => ({ u, f: planFigures(await engagementOf({ id: u.id, role: "eleve", timezone: u.timezone })) })));
  return (
    <Panel>
      {rows.length === 0 && <Empty>Personne n&apos;étudie gratuitement pour le moment.</Empty>}
      <ul className="divide-y divide-line">
        {rows.map(({ u, f }) => {
          const s = situationOf(u);
          return (
            <li key={u.id}><Link href={`/admin/personnes/${u.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-4 hover:underline">
              <span className="min-w-48 flex-1 font-bold">{u.first_name} {u.last_name}</span>
              <Badge tone={s.tone}>{s.label}</Badge>
              <span className="text-sm text-muted">Utilisé : {f.used} · reste : {f.left}</span>
              <ChevronRight className="h-5 w-5 text-muted" />
            </Link><div className="pb-4"><QuickPlan userId={u.id} name={u.first_name} /></div></li>
          );
        })}
      </ul>
    </Panel>
  );
}

async function Paying({ users }: { users: U[] }) {
  const { start, end } = monthBounds(new Date(nowMs()));
  // Minutes étudiées ce mois-ci, hors premier cours et cours offerts
  const studied = await query<{ student_id: string; m: number }>(
    `SELECT student_id, SUM(COALESCE(teacher_minutes, student_minutes, duration_min)) AS m FROM lessons
      WHERE status = 'booked' AND is_trial = 0 AND offered = 0 AND starts_at >= ? AND starts_at < ? AND starts_at + INTERVAL duration_min MINUTE < UTC_TIMESTAMP()
        AND (COALESCE(teacher_outcome, student_outcome) IN ('done', 'early') OR (teacher_outcome IS NULL AND student_outcome IS NULL AND started_at IS NOT NULL))
      GROUP BY student_id`,
    [start, end],
  );
  const min = new Map(studied.map((r) => [r.student_id, Number(r.m)]));
  return (
    <Panel text="Les prélèvements se suivent dans « Paiements et dons ».">
      {users.length === 0 && <Empty>Personne ne paie pour le moment.</Empty>}
      <ul className="divide-y divide-line">
        {users.map((u) => {
          const m = min.get(u.id) ?? 0;
          return (
            <li key={u.id}><Link href={`/admin/personnes/${u.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-4 hover:underline">
              <span className="min-w-48 flex-1 font-bold">{u.first_name} {u.last_name}</span>
              <Badge tone="violet">{tierOf(u.sponsor_tier)?.name} ×{u.sponsor_tier ?? 1}</Badge>
              {!u.card_label && <Badge tone="amber">Carte manquante</Badge>}
              <span className="text-sm text-muted">Ce mois-ci : {formatHours(m)} · {money(sponsorAmount(m, u.sponsor_tier ?? 1, u.currency), u.currency)}</span>
              <ChevronRight className="h-5 w-5 text-muted" />
            </Link><div className="pb-4"><QuickPlan userId={u.id} name={u.first_name} /></div></li>
          );
        })}
      </ul>
    </Panel>
  );
}
