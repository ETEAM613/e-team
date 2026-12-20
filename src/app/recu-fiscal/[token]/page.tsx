import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { donationByReceiptToken, getTaxInfo, receiptsByEmail } from "@/lib/server/receipts";
import { formatEuros, formatDate, parisDate } from "@/lib/cerfa";
import ReceiptInfoForm from "./ReceiptInfoForm";

export const metadata: Metadata = { title: "Mon reçu fiscal", robots: { index: false } };

export default async function ReceiptInfoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const d = await donationByReceiptToken(token);
  if (!d) {
    return (
      <div className="container-page max-w-xl py-16 text-center">
        <h1 className="text-2xl font-extrabold">Lien introuvable</h1>
        <p className="mt-3 text-muted">Ce lien n&apos;est plus valable. Écrivez-nous à contact@e-team.fr et nous vous enverrons votre reçu.</p>
      </div>
    );
  }
  const [info, receipts] = await Promise.all([getTaxInfo(d.email), receiptsByEmail(d.email)]);
  const [first, ...rest] = d.name.split(" ");

  return (
    <div className="container-page max-w-2xl py-12">
      <div className="rounded-[2rem] border border-line bg-white p-7 sm:p-9">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-white">
          <FileText className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold">Votre reçu fiscal</h1>
        <p className="mt-2 text-muted">
          Merci pour votre don ! Pour établir votre reçu fiscal (Cerfa n° 11580), indiquez les coordonnées qui doivent y figurer. Il vous est envoyé aussitôt par e-mail.
        </p>
        <div className="mt-6">
          <ReceiptInfoForm token={token} initial={info} defaultName={{ first: first ?? "", last: rest.join(" ") }} />
        </div>
        {receipts.length > 0 && (
          <div className="mt-8 border-t border-line pt-6">
            <h2 className="font-extrabold">Vos reçus</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {receipts.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface px-4 py-3">
                  <span>
                    <strong>n° {r.number_label}</strong> · {formatEuros(r.amount_cents)} € · don du {formatDate(parisDate(new Date(r.donation_date)))}
                  </span>
                  <a href={`/recu/${r.token}`} target="_blank" className="font-bold text-brand-600 hover:underline">
                    Télécharger (PDF)
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
