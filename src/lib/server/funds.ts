import "server-only";
import { query } from "./db";
import { migrate } from "./migrate";

export type Fund = { id: string; title: string; description: string; goal: number; raised: number; active: boolean };

/** Cagnottes de dons (élèves en attente, tablettes pour les enseignants…). */
export async function listFunds(includeInactive = false): Promise<Fund[]> {
  if (!process.env.DATABASE_URL) return [];
  await migrate();
  const rows = await query<{ id: string; title: string; description: string; goal_eur: number; raised_eur: number; active: number }>(
    `SELECT id, title, description, goal_eur, raised_eur, active FROM funds ${includeInactive ? "" : "WHERE active = 1"} ORDER BY sort_order, created_at`,
  );
  return rows.map((r) => ({ id: r.id, title: r.title, description: r.description, goal: r.goal_eur, raised: r.raised_eur, active: !!r.active }));
}
