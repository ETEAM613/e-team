import "server-only";
import { query } from "./db";
import { migrate } from "./migrate";
import { HOUR_EUR, TO_EUR, type Currency } from "@/lib/engagement";

// Chiffres réels du tableau de transparence, calculés à partir des dons payés et des cours financés.
// Les dons en dollars ou en shekels sont comptés en équivalent euros (approximatif).

const toEur = (rows: { currency: Currency; cents: number }[]) => rows.reduce((s, r) => s + (Number(r.cents) / 100) * TO_EUR[r.currency], 0);

/** Cours offerts par la cagnotte : cours d'essai et cours des élèves parrainés, qui ont vraiment eu lieu. */
const FUNDED = `FROM lessons l JOIN users u ON u.id = l.student_id
  WHERE l.status = 'booked' AND l.starts_at + INTERVAL l.duration_min MINUTE < UTC_TIMESTAMP()
    AND (l.is_trial = 1 OR l.offered = 1 OR u.engagement = 'sponsored')
    AND (COALESCE(l.teacher_outcome, l.student_outcome) IN ('done', 'early')
         OR (l.teacher_outcome IS NULL AND l.student_outcome IS NULL AND l.started_at IS NOT NULL))`;
const MINUTES = "COALESCE(l.teacher_minutes, l.student_minutes, l.duration_min)";

export async function transparencyFigures() {
  await migrate();
  const [paid, donors, sponsored, funded, monthsPaid, monthsFunded] = await Promise.all([
    query<{ currency: Currency; cents: number }>("SELECT currency, SUM(amount_cents) AS cents FROM donations WHERE status = 'paid' GROUP BY currency"),
    query<{ n: number }>("SELECT COUNT(DISTINCT email) AS n FROM donations WHERE status = 'paid'"),
    query<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE engagement = 'sponsored' AND is_test = 0"),
    query<{ n: number; m: number }>(`SELECT COUNT(*) AS n, COALESCE(SUM(${MINUTES}), 0) AS m ${FUNDED}`),
    query<{ ym: string; currency: Currency; cents: number }>(
      `SELECT DATE_FORMAT(paid_at, '%Y-%m') AS ym, currency, SUM(amount_cents) AS cents FROM donations
        WHERE status = 'paid' AND paid_at >= DATE_FORMAT(UTC_TIMESTAMP() - INTERVAL 5 MONTH, '%Y-%m-01') GROUP BY ym, currency`,
    ),
    query<{ ym: string; m: number }>(
      `SELECT DATE_FORMAT(l.starts_at, '%Y-%m') AS ym, SUM(${MINUTES}) AS m ${FUNDED}
         AND l.starts_at >= DATE_FORMAT(UTC_TIMESTAMP() - INTERVAL 5 MONTH, '%Y-%m-01') GROUP BY ym`,
    ),
  ]);

  const value = (minutes: number) => (Number(minutes) / 60) * HOUR_EUR;
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1));
    const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const label = new Intl.DateTimeFormat("fr-FR", { month: "short", timeZone: "UTC" }).format(d);
    return {
      label: label.charAt(0).toUpperCase() + label.slice(1),
      collected: Math.round(toEur(monthsPaid.filter((r) => r.ym === ym))),
      distributed: Math.round(value(monthsFunded.find((r) => r.ym === ym)?.m ?? 0)),
    };
  });

  return {
    collected: Math.round(toEur(paid)),
    distributed: Math.round(value(funded[0]?.m ?? 0)),
    sponsoredStudents: Number(sponsored[0]?.n ?? 0),
    fundedLessons: Number(funded[0]?.n ?? 0),
    donors: Number(donors[0]?.n ?? 0),
    months,
  };
}
