import { money, type Currency } from "@/lib/engagement";
import { Badge, Empty } from "./ui";

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const KIND: Record<string, string> = { don: "Don", don_mensuel: "Don mensuel", parrainage: "Parrainage" };

export type DonationRow = { id: string; kind: string; name: string; email: string; amount_cents: number; currency: Currency; status: string; period: string | null; created_at: Date; error: string | null; dedication: string | null };

/** Versements, avec leur dédicace. */
export default function DonationList({ donations, who = true }: { donations: DonationRow[]; who?: boolean }) {
  if (!donations.length) return <Empty>Aucun versement pour le moment.</Empty>;
  return (
    <ul className="divide-y divide-line">
      {donations.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
          <div className="min-w-56 flex-1">
            <p className="font-bold">{who ? d.name : (KIND[d.kind] ?? d.kind)}</p>
            <p className="text-sm text-muted">{who ? `${KIND[d.kind] ?? d.kind} · ${d.email} · ` : ""}{dateFmt.format(new Date(d.created_at))}{d.period ? ` · ${d.period}` : ""}</p>
            {d.dedication && <p className="mt-1.5 whitespace-pre-line rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">{d.dedication}</p>}
            {d.status === "failed" && d.error && <p className="mt-1 text-sm text-rose-700">{d.error}</p>}
          </div>
          <strong className="text-lg">{money(d.amount_cents / 100, d.currency)}</strong>
          <Badge tone={d.status === "paid" ? "green" : d.status === "failed" ? "rose" : "amber"}>{d.status === "paid" ? "Payé" : d.status === "failed" ? "Échoué" : "Pas terminé"}</Badge>
        </li>
      ))}
    </ul>
  );
}
