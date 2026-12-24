import { getCurrentUser } from "@/lib/server/auth";
import { unreadCount } from "@/lib/server/messages";

/** La page ouverte fait signe toutes les 30 s : la personne est en ligne, et sa pastille de messages se met à jour. */
export async function GET() {
  const user = await getCurrentUser();
  return Response.json({ unread: user ? await unreadCount(user.id) : 0 }, { headers: { "Cache-Control": "no-store" } });
}
