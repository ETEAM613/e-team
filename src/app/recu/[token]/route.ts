import { receiptPdfByToken } from "@/lib/server/receipts";

// Téléchargement d'un reçu fiscal par son lien personnel (impossible à deviner).
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await receiptPdfByToken(token);
  if (!r) return new Response("Reçu introuvable.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(new Uint8Array(r.pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="Recu-fiscal-${r.number_label}.pdf"`,
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });
}
