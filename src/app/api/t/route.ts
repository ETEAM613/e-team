import { getCurrentUser } from "@/lib/server/auth";
import { recordBatch, type ClientBatch } from "@/lib/server/analytics";

// Reçoit les pages vues et les clics envoyés par le navigateur (composant Tracker).
export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) return new Response(null, { status: 204 });
  try {
    const text = await request.text();
    if (text.length > 64_000) return new Response(null, { status: 413 });
    const batch = JSON.parse(text) as ClientBatch;
    const user = await getCurrentUser();
    // L'équipe e-team (admin) n'est pas comptée dans les statistiques
    if (user?.role !== "admin") await recordBatch(batch, user?.id ?? null);
  } catch (err) {
    console.error("[e-team] statistiques :", err);
  }
  return new Response(null, { status: 204 });
}
