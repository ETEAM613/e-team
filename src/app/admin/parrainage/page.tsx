import type { Metadata } from "next";
import Link from "next/link";
import { Clock, HandHeart, HeartHandshake, PiggyBank } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { monthBounds } from "@/lib/server/engagement";
import { listFunds } from "@/lib/server/funds";
import { nowMs } from "@/lib/server/clock";
import { declineRequest, grantHours } from "@/app/actions/engagement";
import { eur, formatHours, money, sponsorAmount, tierOf, TIERS, TO_EUR, type Currency } from "@/lib/engagement";
import { input } from "@/components/ui";
import FundForm from "./FundForm";

export const metadata: Metadata = { title: "Parrainage" };

const SITUATION: Record<string, string> = { etudiant: "Étudiant(e)", difficultes: "Difficultés financières", autre: "Autre" };
const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });

type U = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  engagement: string;
  sponsor_tier: number | null;
  currency: Currency;
  sponsored_minutes: number;
  sponsor_request: string | null;
  engagement_at: Date | null;
};

export default async function SponsorshipAdminPage() {
  await requireAdmin();
  const { start, end } = monthBounds(new Date(nowMs()));

  const users = await query<U>(
    `SELECT id, first_name, last_name, email, engagement, sponsor_tier, currency, sponsored_minutes, sponsor_request, engagement_at
       FROM users WHERE engagement <> 'none' ORDER BY engagement_at DESC`,
  );
  // Minutes étudiées ce mois-ci (cours effectués) et minutes utilisées par les élèves parrainés
  const studied = await query<{ student_id: string; m: number }>(
    `SELECT student_id, SUM(COALESCE(teacher_minutes, student_minutes, duration_min)) AS m FROM lessons
      WHERE status = 'booked' AND starts_at >= ? AND starts_at < ? AND starts_at + INTERVAL duration_min MINUTE < UTC_TIMESTAMP()
        AND COALESCE(teacher_outcome, student_outcome, 'done') IN ('done', 'early')
      GROUP BY student_id`,
    [start, end],
  );
  const used = await query<{ student_id: string; m: number }>(
    `SELECT l.student_id, SUM(l.duration_min) AS m FROM lessons l JOIN users u ON u.id = l.student_id
      WHERE u.engagement = 'sponsored' AND l.status = 'booked' AND l.is_trial = 0 AND l.created_at >= COALESCE(u.engagement_at, '1970-01-01')
      GROUP BY l.student_id`,
  );
  const studiedBy = new Map(studied.map((r) => [r.student_id, Number(r.m)]));
  const usedBy = new Map(used.map((r) => [r.student_id, Number(r.m)]));

  const waiting = users.filter((u) => u.engagement === "waiting");
  const sponsored = users.filter((u) => u.engagement === "sponsored");
  const sponsors = users.filter((u) => u.engagement === "sponsor");
  // Total en euros (équivalent approximatif pour les parrains en dollars ou en shekels)
  const monthDonations = Math.round(
    sponsors.reduce((s, u) => s + sponsorAmount(studiedBy.get(u.id) ?? 0, u.sponsor_tier ?? 1, u.currency) * TO_EUR[u.currency], 0),
  );
  const offeredMinutes = sponsors.reduce((s, u) => s + (studiedBy.get(u.id) ?? 0) * (u.sponsor_tier ?? 1), 0);
  const grantedTotal = sponsored.reduce((s, u) => s + u.sponsored_minutes, 0);
  const usedTotal = sponsored.reduce((s, u) => s + (usedBy.get(u.id) ?? 0), 0);
  const funds = await listFunds(true);

  const stats = [
    { label: "Parrains", value: String(sponsors.length), tone: "from-brand-500 to-indigo-700", icon: HandHeart },
    { label: "Dons du mois (en cours)", value: eur(monthDonations), tone: "from-emerald-400 to-teal-600", icon: PiggyBank },
    { label: "En attente de parrainage", value: String(waiting.length), tone: "from-amber-400 to-orange-500", icon: Clock },
    { label: "Heures parrainées (utilisées / accordées)", value: `${formatHours(usedTotal)} / ${formatHours(grantedTotal)}`, tone: "from-pink-500 to-rose-500", icon: HeartHandshake },
  ];

  return (
    <div className="container-page py-12">
      <Link href="/admin" className="text-sm font-semibold text-muted hover:text-ink">← Administration</Link>
      <h1 className="mt-2 text-4xl font-extrabold">Parrainage et cagnottes</h1>
      <p className="mt-2 text-muted">
        Ce mois-ci, les parrains offrent {formatHours(offeredMinutes)} d&apos;étude. Les montants seront prélevés automatiquement en fin de mois une fois les
        paiements activés.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(({ label, value, tone, icon: Icon }) => (
          <div key={label} className={`rounded-[1.5rem] bg-gradient-to-br p-5 text-white ${tone}`}>
            <Icon className="h-6 w-6 text-white/80" />
            <p className="mt-3 font-display text-2xl font-extrabold">{value}</p>
            <p className="text-sm text-white/85">{label}</p>
          </div>
        ))}
      </div>

      {/* Demandes en attente */}
      <section className="mt-12">
        <h2 className="text-2xl font-extrabold">Demandes en attente</h2>
        {waiting.length === 0 && <p className="mt-4 rounded-2xl border border-dashed border-line bg-white p-6 text-center text-muted">Aucune demande en attente.</p>}
        <div className="mt-4 space-y-4">
          {waiting.map((u) => {
            let req: { situation?: string; message?: string; phone?: string } = {};
            try {
              req = JSON.parse(u.sponsor_request ?? "{}");
            } catch {}
            return (
              <article key={u.id} className="rounded-[1.5rem] border border-line bg-white p-6">
                <p className="text-lg font-extrabold">
                  {u.first_name} {u.last_name} <span className="text-sm font-semibold text-muted">· {u.email}</span>
                </p>
                <p className="text-sm text-muted">
                  {SITUATION[req.situation ?? ""] ?? "—"}
                  {req.phone ? ` · ${req.phone}` : ""}
                  {u.engagement_at ? ` · demande du ${dateFmt.format(new Date(u.engagement_at))}` : ""}
                </p>
                <p className="mt-3 whitespace-pre-line rounded-2xl bg-surface p-4 text-sm">« {req.message} »</p>
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <form action={grantHours.bind(null, u.id)} className="flex items-end gap-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-bold text-muted">Heures offertes</span>
                      <input name="hours" type="number" min={0.5} step={0.5} defaultValue={5} className={`${input} !w-28 !py-2`} />
                    </label>
                    <button className="rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-600">Accepter</button>
                  </form>
                  <form action={declineRequest.bind(null, u.id)}>
                    <button className="rounded-full bg-rose-50 px-5 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-100">Refuser</button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Élèves parrainés */}
      <section className="mt-12">
        <h2 className="text-2xl font-extrabold">Élèves parrainés</h2>
        <div className="mt-4 overflow-x-auto rounded-[1.5rem] border border-line bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-5 py-3 font-bold">Élève</th>
                <th className="px-5 py-3 font-bold">Utilisées</th>
                <th className="px-5 py-3 font-bold">Restantes</th>
                <th className="px-5 py-3 font-bold">Heures accordées (modifier)</th>
              </tr>
            </thead>
            <tbody>
              {sponsored.length === 0 && (
                <tr><td colSpan={4} className="px-5 py-6 text-center text-muted">Aucun élève parrainé pour le moment.</td></tr>
              )}
              {sponsored.map((u) => {
                const usedMin = usedBy.get(u.id) ?? 0;
                return (
                  <tr key={u.id} className="border-t border-line">
                    <td className="px-5 py-3 font-semibold">{u.first_name} {u.last_name}<span className="block text-xs font-normal text-muted">{u.email}</span></td>
                    <td className="px-5 py-3">{formatHours(usedMin)}</td>
                    <td className="px-5 py-3 font-bold">{formatHours(Math.max(0, u.sponsored_minutes - usedMin))}</td>
                    <td className="px-5 py-3">
                      <form action={grantHours.bind(null, u.id)} className="flex items-center gap-2">
                        <input name="hours" type="number" min={0} step={0.5} defaultValue={u.sponsored_minutes / 60} className={`${input} !w-24 !py-1.5`} />
                        <button className="rounded-full bg-ink px-4 py-1.5 text-xs font-bold text-white">Enregistrer</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Parrains */}
      <section className="mt-12">
        <h2 className="text-2xl font-extrabold">Parrains</h2>
        <p className="mt-1 text-sm text-muted">
          Répartition : {TIERS.map((t) => `${t.name} ${sponsors.filter((u) => u.sponsor_tier === t.level).length}`).join(" · ")}
        </p>
        <div className="mt-4 overflow-x-auto rounded-[1.5rem] border border-line bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-5 py-3 font-bold">Parrain</th>
                <th className="px-5 py-3 font-bold">Niveau</th>
                <th className="px-5 py-3 font-bold">Étudié ce mois</th>
                <th className="px-5 py-3 font-bold">Offert</th>
                <th className="px-5 py-3 font-bold">Don du mois</th>
              </tr>
            </thead>
            <tbody>
              {sponsors.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-6 text-center text-muted">Aucun parrain pour le moment.</td></tr>
              )}
              {sponsors.map((u) => {
                const m = studiedBy.get(u.id) ?? 0;
                const level = u.sponsor_tier ?? 1;
                return (
                  <tr key={u.id} className="border-t border-line">
                    <td className="px-5 py-3 font-semibold">{u.first_name} {u.last_name}<span className="block text-xs font-normal text-muted">{u.email}</span></td>
                    <td className="px-5 py-3">{tierOf(level)?.name} ×{level}</td>
                    <td className="px-5 py-3">{formatHours(m)}</td>
                    <td className="px-5 py-3">{formatHours(m * level)}</td>
                    <td className="px-5 py-3 font-extrabold">{money(sponsorAmount(m, level, u.currency), u.currency)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Cagnottes */}
      <section className="mt-12">
        <h2 className="text-2xl font-extrabold">Cagnottes</h2>
        <p className="mt-1 text-sm text-muted">Affichées sur la page publique « Cagnottes et dons ». Le montant collecté sera mis à jour automatiquement avec les paiements.</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {funds.map((f) => (
            <FundForm key={f.id} fund={f} />
          ))}
          <FundForm fund={null} />
        </div>
      </section>
    </div>
  );
}
