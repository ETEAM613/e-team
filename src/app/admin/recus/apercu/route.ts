import { getCurrentUser } from "@/lib/server/auth";
import { previewPdf } from "@/lib/server/receipts";

// Aperçu (non valable) du reçu avec la signature actuelle — administration seulement.
export async function GET() {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return new Response("Accès réservé.", { status: 403 });
  const pdf = await previewPdf();
  return new Response(new Uint8Array(pdf), { headers: { "content-type": "application/pdf", "cache-control": "no-store" } });
}
