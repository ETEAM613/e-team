import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { eur, HOUR_EUR } from "@/lib/engagement";
import type { Teacher } from "@/lib/data";
import { query } from "./db";
import { migrate } from "./migrate";

export type Figure = { v: string; l: string; big: boolean };

/**
 * Chiffres mis en avant sur l'accueil et la page des cagnottes : heures étudiées et élèves en attente de parrainage.
 * Ce sont les vrais chiffres. Tant que l'un d'eux est à zéro, il n'est pas affiché.
 */
export async function impactFigures(): Promise<Figure[]> {
  const big: Figure[] = [];
  if (process.env.DATABASE_URL) {
    await migrate();
    const [[studied], [waiting]] = await Promise.all([
      query<{ m: number | null }>(
        `SELECT SUM(COALESCE(l.teacher_minutes, l.student_minutes, l.duration_min)) AS m FROM lessons l JOIN users u ON u.id = l.student_id
          WHERE u.is_test = 0 AND l.status = 'booked' AND l.starts_at + INTERVAL l.duration_min MINUTE < UTC_TIMESTAMP()
            AND (COALESCE(l.teacher_outcome, l.student_outcome) IN ('done', 'early')
                 OR (l.teacher_outcome IS NULL AND l.student_outcome IS NULL AND l.started_at IS NOT NULL))`,
      ),
      query<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE engagement = 'waiting' AND status = 'active' AND is_test = 0 AND deleted_at IS NULL"),
    ]);
    const hours = Math.floor(Number(studied?.m ?? 0) / 60);
    const n = Number(waiting?.n ?? 0);
    if (hours > 0) big.push({ v: `${hours.toLocaleString("fr-FR")} h`, l: hours > 1 ? "déjà étudiées sur e-team" : "déjà étudiée sur e-team", big: true });
    if (n > 0) big.push({ v: String(n), l: n > 1 ? "élèves attendent d'être parrainés" : "élève attend d'être parrainé", big: true });
  }
  if (!big.length) big.push({ v: "100 %", l: "des dons vont aux élèves", big: true });
  return [...big, { v: eur(HOUR_EUR), l: "= 1 heure d'étude offerte", big: false }, { v: "66 %", l: "déductibles d'impôt (CERFA)", big: false }];
}

/** Quelques enseignants au hasard, pour ne pas montrer toujours les mêmes. Avec `seed`, le tirage reste le même tant que `seed` ne change pas. */
export function someTeachers(list: Teacher[], n: number, seed: string = randomUUID()) {
  const rank = new Map(list.map((t) => [t.id, createHash("md5").update(seed + t.id).digest("hex")]));
  return [...list].sort((a, b) => rank.get(a.id)!.localeCompare(rank.get(b.id)!)).slice(0, n);
}
