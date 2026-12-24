import { cookies } from "next/headers";
import { json, withUser } from "@/lib/server/app-api";
import { openCookie } from "@/lib/server/auth";

/**
 * Ouvre l'administration du site dans l'application, avec le compte déjà connecté sur le téléphone.
 * Le jeton arrive dans l'en-tête « Authorization » (jamais dans l'adresse) : un simple lien ne peut donc connecter personne.
 */
export const GET = withUser(async (user, request) => {
  if (user.role !== "admin" || !request.headers.get("authorization")) return json({ error: "Cette page est réservée à l'équipe." }, 403);
  const to = new URL(request.url).searchParams.get("vers") ?? "";
  await openCookie(await cookies());
  return new Response(null, { status: 303, headers: { Location: /^\/admin(\/[\w/-]*)?$/.test(to) ? to : "/admin", "Cache-Control": "no-store" } });
});
