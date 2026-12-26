import "server-only";
import { headers } from "next/headers";

// Freins contre les essais en rafale (mots de passe, inscriptions, cartes volées, messages) : site et application mobile.

/** `max` essais par clé en 15 minutes. */
const tries = new Map<string, { n: number; until: number }>();
export function tooMany(key: string, max: number) {
  const now = Date.now();
  if (tries.size > 10_000) for (const [k, v] of tries) if (v.until < now) tries.delete(k);
  const t = tries.get(key);
  if (!t || t.until < now) {
    tries.set(key, { n: 1, until: now + 15 * 60_000 });
    return false;
  }
  return ++t.n > max;
}
export const forget = (key: string) => void tries.delete(key);
export const SLOW_DOWN = "Trop d'essais. Nouvel essai possible dans 15 minutes, ou avec « Mot de passe oublié ».";
export const TOO_MANY = "Beaucoup d'essais viennent d'être faits. Nouvel essai possible dans 15 minutes.";

/** Même frein, par connexion internet. Sans adresse connue, on ne bloque personne. */
export async function tooManyFromHere(what: string, max: number) {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "";
  return !!ip && tooMany(`${what}:ip:${ip}`, max);
}
