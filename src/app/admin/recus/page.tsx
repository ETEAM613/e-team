import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, FileText } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { getSignature, listReceipts, pendingReceipts, receiptTotals } from "@/lib/server/receipts";
import { adminIssuePending, adminResendReceipt } from "@/app/actions/receipts";
import { ASSOCIATION, formatEuros, RECEIPT_PREFIX } from "@/lib/cerfa";
import SignaturePad from "./SignaturePad";

export const metadata: Metadata = { title: "Reçus fiscaux" };

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });

export default async function ReceiptsAdminPage() {
  await requireAdmin();
  const [signature, receipts, pending, totals] = await Promise.all([getSignature(), listReceipts(), pendingReceipts(), receiptTotals()]);

  return (
    <div className="container-page max-w-6xl py-12">
      <Link href="/admin" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Administration
      </Link>
      <h1 className="mt-3 flex items-center gap-3 text-4xl font-extrabold">
        <FileText className="h-9 w-9" /> Reçus fiscaux
      </h1>
      <p className="mt-2 max-w-3xl text-muted">
        Cerfa n° 11580 au nom de <strong className="text-ink">{ASSOCIATION.name}</strong> (RNA {ASSOCIATION.rna}). Chaque don payé en euros reçoit
        automatiquement son reçu, envoyé par e-mail avec le PDF : article 200 pour un particulier, 238 bis pour une entreprise, « œuvre d&apos;intérêt
        général », don manuel, carte bancaire. Numérotation continue par année : {RECEIPT_PREFIX}-2026-0001, {RECEIPT_PREFIX}-2026-0002… (série propre au
        site, distincte du générateur de CERFA).
      </p>

      <section className="mt-8 grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="rounded-[2rem] border border-line bg-white p-7">
          <h2 className="text-lg font-extrabold">Signature</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Elle apparaît sur chaque reçu, sans nom, sous « Fait à Paris, le … ».</p>
          <SignaturePad current={signature} />
          <a href="/admin/recus/apercu" target="_blank" className="mt-4 inline-block text-sm font-bold text-brand-600 hover:underline">
            Voir un aperçu du reçu (PDF, non valable)
          </a>
        </div>
        <div className="rounded-[2rem] border border-line bg-white p-7">
          <h2 className="text-lg font-extrabold">Bilan par année</h2>
          <p className="mt-1 text-sm text-muted">Pour la déclaration annuelle des reçus émis.</p>
          {totals.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Aucun reçu émis pour le moment.</p>
          ) : (
            <table className="mt-4 w-full text-sm">
              <thead className="text-left text-muted">
                <tr><th className="py-1">Année</th><th>Reçus</th><th>Particuliers</th><th>Entreprises</th><th>Total</th></tr>
              </thead>
              <tbody>
                {totals.map((t) => (
                  <tr key={t.year} className="border-t border-line">
                    <td className="py-2 font-bold">{t.year}</td>
                    <td>{t.n}</td>
                    <td>{formatEuros(Number(t.particuliers))} €</td>
                    <td>{formatEuros(Number(t.entreprises))} €</td>
                    <td className="font-extrabold">{formatEuros(Number(t.total))} €</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {pending.length > 0 && (
        <section className="mt-6 rounded-[2rem] border border-amber-300 bg-amber-50 p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">En attente ({pending.length})</h2>
            {signature && (
              <form action={adminIssuePending}>
                <button className="rounded-full bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-700">Émettre ceux qui sont complets</button>
              </form>
            )}
          </div>
          <ul className="mt-3 space-y-2 text-sm">
            {pending.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 rounded-2xl bg-white px-4 py-3">
                <span>
                  <strong>{p.name}</strong> · {p.email} · {formatEuros(p.amount_cents)} € · {dateFmt.format(new Date(p.paid_at))}
                </span>
                <span className="font-semibold text-amber-800">
                  {!p.has_info ? "Adresse du donateur manquante (lien envoyé par e-mail)" : !signature ? "Signature manquante" : "Prêt à émettre"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-6 rounded-[2rem] border border-line bg-white p-7">
        <h2 className="text-lg font-extrabold">Reçus émis ({receipts.length})</h2>
        {receipts.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Aucun reçu pour le moment.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-muted">
                <tr><th className="py-1">N°</th><th>Donateur</th><th>Montant</th><th>Don du</th><th>Envoyé</th><th></th></tr>
              </thead>
              <tbody>
                {receipts.map((r) => (
                  <tr key={r.id} className="border-t border-line">
                    <td className="py-2 font-bold">{r.number_label}</td>
                    <td>
                      {r.donor_name} <span className="text-xs text-muted">({r.donor_type === "entreprise" ? "238 bis" : "200"})</span>
                      <span className="block text-xs text-muted">{r.email}</span>
                    </td>
                    <td className="font-bold">{formatEuros(r.amount_cents)} €</td>
                    <td>{dateFmt.format(new Date(r.donation_date))}</td>
                    <td>{r.emailed_at ? dateFmt.format(new Date(r.emailed_at)) : "—"}</td>
                    <td className="whitespace-nowrap text-right">
                      <a href={`/recu/${r.token}`} target="_blank" className="mr-3 font-bold text-brand-600 hover:underline">PDF</a>
                      <form action={adminResendReceipt} className="inline">
                        <input type="hidden" name="id" value={r.id} />
                        <button className="font-bold text-muted hover:text-ink">Renvoyer</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
