import "server-only";
import { getCurrentUser, issueSession, type CurrentUser } from "./auth";

// Outils des accès réservés à l'application mobile (/api/app/…).
// L'application envoie son jeton dans l'en-tête « Authorization: Bearer » ; aucun cookie n'est utilisé.

// Essai de l'application dans un navigateur, sur l'ordinateur de développement uniquement
const DEV_HEADERS: Record<string, string> =
  process.env.NODE_ENV === "production"
    ? {}
    : { "Access-Control-Allow-Origin": "http://localhost:8081", "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store", ...DEV_HEADERS } });
export const options = () => new Response(null, { status: 204, headers: DEV_HEADERS });

/** Corps JSON de la requête (objet), 20 Ko au maximum (davantage quand il contient une photo). */
export const WITH_PHOTO = 700_000;
export async function body(request: Request, max = 20_000): Promise<Record<string, unknown>> {
  try {
    const text = await request.text();
    const v = text.length > max ? null : JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/** Accès ouvert à tous : une erreur imprévue donne un message simple, le détail reste dans le journal. */
export function open<P = object>(fn: (request: Request, params: P) => Promise<Response>) {
  return async (request: Request, ctx: { params: Promise<P> }) => {
    if (!process.env.DATABASE_URL) return json({ error: "e-team est momentanément indisponible. Nouvel essai possible dans un instant." }, 503);
    try {
      return await fn(request, await ctx.params);
    } catch (err) {
      console.error("[e-team] application :", err);
      return json({ error: "Un problème est survenu. Nouvel essai possible dans un instant." }, 500);
    }
  };
}

/** Accès réservé à un compte connecté. */
export const withUser = <P = object>(fn: (user: CurrentUser, request: Request, params: P) => Promise<Response>) =>
  open<P>(async (request, params) => {
    const user = await getCurrentUser();
    return user ? fn(user, request, params) : json({ error: "Session terminée, il faut se reconnecter." }, 401);
  });

/** Accès avec ou sans compte (`user` vaut null pour un visiteur, comme sur le site). */
export const withVisitor = <P = object>(fn: (user: CurrentUser | null, request: Request, params: P) => Promise<Response>) => open<P>(async (request, params) => fn(await getCurrentUser(), request, params));

/** Ouvre la session et renvoie ce que l'application garde. */
export async function sessionReply(userId: string) {
  const { token } = await issueSession(userId);
  return json({ token });
}

/** Frein contre les essais en rafale : `max` essais par clé en 15 minutes. */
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

/** Les mêmes champs qu'un formulaire du site, pour utiliser les mêmes vérifications. */
export function asForm(b: Record<string, unknown>) {
  const form = new FormData();
  for (const [k, v] of Object.entries(b)) if (typeof v === "string" || typeof v === "number") form.set(k, String(v));
  return form;
}

/** Liste de textes envoyée par l'application. */
export const strs = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

/** Texte envoyé par l'application (vide si absent ou d'un autre type). */
export const str = (v: unknown) => (typeof v === "string" ? v : "");

export const STUDENTS_ONLY = "Cette page concerne les élèves.";
