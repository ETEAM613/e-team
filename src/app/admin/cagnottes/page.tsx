import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { listFunds } from "@/lib/server/funds";
import { money, type Currency } from "@/lib/engagement";
import { PageTitle } from "../ui";
import FundForm from "./FundForm";

export const metadata: Metadata = { title: "Cagnottes" };

export default async function FundsPage() {
  await requireAdmin();
  const funds = await listFunds(true);
  const got = await query<{ fund_id: string; currency: Currency; cents: string; n: number }>("SELECT fund_id, currency, SUM(amount_cents) AS cents, COUNT(*) AS n FROM donations WHERE status = 'paid' AND fund_id IS NOT NULL GROUP BY fund_id, currency");
  return (
    <>
      <PageTitle title="Cagnottes" text="Ce que les visiteurs voient sur la page « Faire un don ». Les montants reçus ne s'affichent qu'ici." />
      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {funds.map((f) => {
          const mine = got.filter((g) => g.fund_id === f.id);
          return <FundForm key={f.id} fund={f} received={mine.length ? mine.map((g) => `${money(Number(g.cents) / 100, g.currency)} (${g.n} don${g.n > 1 ? "s" : ""})`).join(" + ") : "Aucun don pour le moment"} />;
        })}
        <FundForm fund={null} received="" />
      </div>
    </>
  );
}
