import { json, options, withUser } from "@/lib/server/app-api";
import { unreadCount } from "@/lib/server/messages";

export const OPTIONS = options;

/** L'application ouverte fait signe toutes les 30 s : la personne est en ligne, et sa pastille de messages se met à jour. */
export const GET = withUser(async (user) => json({ unread: await unreadCount(user.id) }));
