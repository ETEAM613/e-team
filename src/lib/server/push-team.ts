import "server-only";
import { query } from "./db";
import { push } from "./push";

/**
 * Prévient toute l'équipe sur son téléphone. Rien de confidentiel (situation d'une personne, contenu d'un message, raison d'un
 * signalement) : une notification se lit sur un écran verrouillé. `test` : compte de démonstration, on ne prévient pas.
 */
export function pushTeam(title: string, path: `/admin${string}`, opts: { body?: string; test?: boolean; ttl?: number } = {}) {
  if (opts.test) return;
  void query<{ id: string }>("SELECT id FROM users WHERE role = 'admin' AND status = 'active'")
    .then((team) => push(team.map((u) => u.id), { title, body: opts.body || "Touche pour voir.", path, ttl: opts.ttl }))
    .catch((err) => console.error("[e-team] notification de l'équipe :", err));
}
