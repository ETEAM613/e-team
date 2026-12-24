import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { setReportHandled } from "@/app/actions/safety";
import { setUserStatus } from "@/app/actions/account";
import { setBinomeRemoved } from "@/app/actions/binome";
import { adminBinomes } from "@/lib/server/binome";
import { btn } from "@/components/ui";

export const metadata: Metadata = { title: "Signalements" };

const dt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

export default async function ReportsPage() {
  await requireAdmin();
  const rows = await query<{ id: string; reported_id: string; reporter_name: string; reported_name: string; reason: string; details: string; excerpt: string; handled: number; created_at: Date; status: string | null; deleted_at: Date | null; role: string | null }>(
    "SELECT r.*, u.status, u.deleted_at, u.role FROM message_reports r LEFT JOIN users u ON u.id = r.reported_id ORDER BY r.handled, r.created_at DESC LIMIT 100",
  );
  const binomes = await adminBinomes();
  return (
    <div className="container-page max-w-4xl py-12">
      <Link href="/admin" className="text-sm font-semibold text-muted hover:text-ink">← Administration</Link>
      <h1 className="mt-3 text-4xl font-extrabold">🚩 Signalements</h1>
      <p className="mt-2 text-muted">Personnes signalées dans la messagerie ou dans les demandes de binôme. À traiter vite, si possible sous 24 heures.</p>
      {!rows.length && <p className="mt-8 rounded-[1.5rem] border border-line bg-white p-6 text-muted">Aucun signalement.</p>}
      <div className="mt-8 space-y-4">
        {rows.map((r) => (
          <article key={r.id} className={`rounded-[1.5rem] border border-line bg-white p-6 ${r.handled ? "opacity-60" : ""}`}>
            <p className="text-xs text-muted">{dt.format(new Date(r.created_at))}</p>
            <h2 className="mt-1 text-lg font-extrabold">{r.reason}</h2>
            <p className="mt-1 text-sm"><b>{r.reporter_name}</b> signale <b>{r.reported_name}</b></p>
            {r.details && <p className="mt-2 whitespace-pre-wrap text-sm">« {r.details} »</p>}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-bold text-brand-600">Voir les derniers messages</summary>
              <p className="mt-2 whitespace-pre-wrap break-words rounded-2xl bg-surface p-4">{r.excerpt || "Aucun message."}</p>
            </details>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <form action={setReportHandled.bind(null, r.id, !r.handled)}><button className={`${btn.outline} !px-4 !py-2 text-sm`}>{r.handled ? "Rouvrir" : "✓ Marquer comme traité"}</button></form>
              {r.deleted_at ? (
                <span className="text-sm text-muted">Compte supprimé</span>
              ) : r.role !== "admin" && r.status ? (
                <form action={setUserStatus.bind(null, r.reported_id, r.status === "active" ? "suspended" : "active")}>
                  <button className={`text-sm font-bold hover:underline ${r.status === "active" ? "text-rose-600" : "text-emerald-600"}`}>
                    {r.status === "active" ? `Suspendre ${r.reported_name}` : `Réactiver ${r.reported_name}`}
                  </button>
                </form>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      <h2 id="binomes" className="mt-12 scroll-mt-24 text-2xl font-extrabold">Demandes de binôme</h2>
      <p className="mt-1 text-muted">Une demande retirée n&apos;est plus visible, et la personne ne peut plus en publier.</p>
      {!binomes.length && <p className="mt-4 rounded-[1.5rem] border border-line bg-white p-6 text-muted">Aucune demande.</p>}
      <div className="mt-4 space-y-3">
        {binomes.map((b) => (
          <article key={b.id} className={`rounded-[1.5rem] border border-line bg-white p-5 ${b.status === "open" ? "" : "opacity-60"}`}>
            <p className="font-bold">{b.name} <span className="font-normal text-muted">· {b.subject} · {b.level}{b.status === "paused" ? " · en pause" : b.status === "removed" ? " · retirée" : ""}</span></p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">« {b.text} »</p>
            <form action={setBinomeRemoved.bind(null, b.id, b.status !== "removed")} className="mt-2">
              <button className={`text-sm font-bold hover:underline ${b.status === "removed" ? "text-emerald-600" : "text-rose-600"}`}>{b.status === "removed" ? "Remettre en ligne" : "Retirer"}</button>
            </form>
          </article>
        ))}
      </div>
    </div>
  );
}
