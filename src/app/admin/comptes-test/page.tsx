import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import TestAccounts from "./TestAccounts";

export const metadata: Metadata = { title: "Comptes pour Apple et Google" };

export default async function TestAccountsPage() {
  await requireAdmin();
  const rows = await query("SELECT id FROM users WHERE is_test = 1 AND deleted_at IS NULL");
  return (
    <div className="container-page max-w-3xl py-12">
      <Link href="/admin" className="text-sm font-semibold text-muted hover:text-ink">← Administration</Link>
      <h1 className="mt-3 text-4xl font-extrabold">📱 Comptes pour Apple et Google</h1>
      <p className="mt-3 text-muted">
        Leurs équipes doivent pouvoir entrer dans l&apos;application pour la vérifier. Ces deux comptes, un élève et un enseignant, sont faits pour ça.
        Ils ne voient pas vos vrais enseignants, et vos élèves ne les voient pas. Un cours vidéo s&apos;ouvre à chaque connexion, et aucun paiement n&apos;est demandé pour réserver.
      </p>
      <TestAccounts exists={rows.length > 0} />
    </div>
  );
}
