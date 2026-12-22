import { query } from "./db";

// Calculs pour la page « Statistiques » de l'administration.

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0) || 0;

export type Top = { name: string; n: number; extra?: string };

async function top(sql: string, params: unknown[]): Promise<Top[]> {
  const rows = await query<{ name: string | null; n: number; extra?: string | null }>(sql, params);
  return rows.map((r) => ({ name: r.name || "Inconnu", n: num(r.n), extra: r.extra ?? undefined }));
}

async function people(where: string, params: unknown[]) {
  const [r] = await query<{ n: number }>(`SELECT COUNT(DISTINCT visitor_id) AS n FROM analytics_events WHERE ${where}`, params);
  return num(r?.n);
}

export async function overview(days: number) {
  const since = new Date(Date.now() - days * 24 * 3600_000);
  const p = [since];

  const [k] = await query<Row>(
    `SELECT COUNT(DISTINCT visitor_id) AS visitors, COUNT(*) AS visits, COALESCE(SUM(pageviews), 0) AS pageviews,
            AVG(TIMESTAMPDIFF(SECOND, started_at, last_at)) AS avg_s, AVG(pageviews <= 1) AS bounce
     FROM analytics_visits WHERE started_at >= ?`,
    p,
  );
  const [nv] = await query<Row>("SELECT COUNT(*) AS n FROM analytics_visitors WHERE first_at >= ?", p);
  const [su] = await query<Row>("SELECT COUNT(*) AS n FROM users WHERE created_at >= ? AND role <> 'admin' AND is_test = 0", p);
  const [bk] = await query<Row>("SELECT COUNT(*) AS n FROM lessons WHERE created_at >= ?", p);
  const [dn] = await query<Row>("SELECT COUNT(*) AS n FROM donations WHERE status = 'paid' AND paid_at >= ?", p);

  const daily = await query<{ d: string; visitors: number; visits: number }>(
    `SELECT DATE_FORMAT(started_at, '%Y-%m-%d') AS d, COUNT(DISTINCT visitor_id) AS visitors, COUNT(*) AS visits
     FROM analytics_visits WHERE started_at >= ? GROUP BY d ORDER BY d`,
    p,
  );

  const [sources, countries, cities, devices, browsers] = await Promise.all([
    top("SELECT source AS name, COUNT(DISTINCT visitor_id) AS n FROM analytics_visits WHERE started_at >= ? GROUP BY source ORDER BY n DESC LIMIT 15", p),
    top("SELECT country AS name, COUNT(DISTINCT visitor_id) AS n FROM analytics_visits WHERE started_at >= ? GROUP BY country ORDER BY n DESC LIMIT 15", p),
    top(
      "SELECT city AS name, COUNT(DISTINCT visitor_id) AS n, MAX(country) AS extra FROM analytics_visits WHERE started_at >= ? AND city IS NOT NULL GROUP BY city ORDER BY n DESC LIMIT 20",
      p,
    ),
    top("SELECT device AS name, COUNT(DISTINCT visitor_id) AS n FROM analytics_visits WHERE started_at >= ? GROUP BY device ORDER BY n DESC", p),
    top(
      "SELECT CONCAT(browser, ' · ', os) AS name, COUNT(*) AS n FROM analytics_visitors WHERE last_at >= ? GROUP BY browser, os ORDER BY n DESC LIMIT 10",
      p,
    ),
  ]);

  const pages = await query<{ path: string; title: string | null; views: number; people: number; avg_ms: number | null; scroll: number | null; exits: number }>(
    `SELECT e.path, MAX(e.label) AS title, COUNT(*) AS views, COUNT(DISTINCT e.visitor_id) AS people,
            AVG(e.duration_ms) AS avg_ms, AVG(e.scroll) AS scroll,
            (SELECT COUNT(*) FROM analytics_visits v WHERE v.started_at >= ? AND v.exit_path = e.path) AS exits
     FROM analytics_events e WHERE e.type = 'page' AND e.at >= ? GROUP BY e.path ORDER BY views DESC LIMIT 40`,
    [since, since],
  );

  const [filters, clicks, actions] = await Promise.all([
    top(
      "SELECT CONCAT(label, ' → ', COALESCE(value, '')) AS name, COUNT(*) AS n FROM analytics_events WHERE type = 'filter' AND at >= ? GROUP BY label, value ORDER BY n DESC LIMIT 30",
      p,
    ),
    top(
      "SELECT label AS name, COUNT(*) AS n, MAX(path) AS extra FROM analytics_events WHERE type IN ('click','submit') AND at >= ? GROUP BY label ORDER BY n DESC LIMIT 30",
      p,
    ),
    top("SELECT label AS name, COUNT(*) AS n FROM analytics_events WHERE type = 'action' AND at >= ? GROUP BY label ORDER BY n DESC", p),
  ]);

  // Entonnoirs : combien de personnes passent chaque étape
  const page = (like: string) => people("type = 'page' AND at >= ? AND path LIKE ?", [since, like]);
  const pageRe = (re: string) => people("type = 'page' AND at >= ? AND path REGEXP ?", [since, re]);
  const action = (like: string) => people("type = 'action' AND at >= ? AND label LIKE ?", [since, like]);
  const all = await people("type = 'page' AND at >= ?", p);
  const [paidDonors] = await query<Row>("SELECT COUNT(*) AS n FROM donations WHERE status = 'paid' AND paid_at >= ?", p);
  const funnels = [
    {
      title: "Trouver un enseignant et réserver",
      steps: [
        { label: "Arrivent sur le site", n: all },
        { label: "Regardent la liste des enseignants", n: await page("/enseignants%") },
        { label: "Ouvrent la fiche d'un enseignant", n: await pageRe("^/enseignants/[^/?]+") },
        { label: "Se connectent ou s'inscrivent", n: await action("Inscription") + (await action("Connexion")) },
        { label: "Réservent un cours", n: await action("Cours réservé") },
      ],
    },
    {
      title: "Inscription",
      steps: [
        { label: "Arrivent sur le site", n: all },
        { label: "Ouvrent la page d'inscription", n: await page("/inscription%") },
        { label: "Créent leur compte", n: await action("Inscription") },
      ],
    },
    {
      title: "Dons",
      steps: [
        { label: "Arrivent sur le site", n: all },
        { label: "Ouvrent la page Don", n: await page("/don%") },
        { label: "Commencent un don (vont sur Stripe)", n: await action("Don%commencé%") },
        { label: "Dons payés", n: num(paidDonors?.n) },
      ],
    },
    {
      title: "Parrainage",
      steps: [
        { label: "Arrivent sur le site", n: all },
        { label: "Ouvrent « Mon engagement »", n: await page("/mon-engagement%") },
        { label: "Demandent à être parrainés", n: await action("Demande de parrainage") },
      ],
    },
  ];

  return {
    kpi: {
      visitors: num(k?.visitors),
      newVisitors: num(nv?.n),
      visits: num(k?.visits),
      pageviews: num(k?.pageviews),
      avgSeconds: Math.round(num(k?.avg_s)),
      bounce: num(k?.bounce),
      signups: num(su?.n),
      bookings: num(bk?.n),
      donations: num(dn?.n),
    },
    daily: daily.map((d) => ({ d: d.d, visitors: num(d.visitors), visits: num(d.visits) })),
    sources,
    countries,
    cities,
    devices,
    browsers,
    pages: pages.map((r) => ({
      path: r.path,
      title: r.title,
      views: num(r.views),
      people: num(r.people),
      avgSeconds: r.avg_ms == null ? null : Math.round(num(r.avg_ms) / 1000),
      scroll: r.scroll == null ? null : Math.round(num(r.scroll)),
      exits: num(r.exits),
    })),
    filters,
    clicks,
    actions,
    funnels,
  };
}

export type VisitorRow = {
  id: string;
  user_id: string | null;
  first_name: string | null;
  last_name: string | null;
  role: string | null;
  last_at: Date;
  first_at: Date;
  country: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  first_source: string | null;
  visits: number;
  pageviews: number;
  last_page: string | null;
};

export async function recentVisitors(limit = 60) {
  return query<VisitorRow>(
    `SELECT v.id, v.user_id, u.first_name, u.last_name, u.role, v.last_at, v.first_at, v.country, v.city, v.device, v.browser, v.first_source, v.visits, v.pageviews,
            (SELECT exit_path FROM analytics_visits x WHERE x.visitor_id = v.id ORDER BY x.last_at DESC LIMIT 1) AS last_page
     FROM analytics_visitors v LEFT JOIN users u ON u.id = v.user_id
     WHERE v.pageviews > 0
     ORDER BY v.last_at DESC LIMIT ?`,
    [limit],
  );
}

export async function members(limit = 100) {
  return query<{
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: string;
    created_at: Date;
    place: string | null;
    source: string | null;
    last_seen: Date | null;
    pages: number | null;
    lessons: number;
  }>(
    `SELECT u.id, u.first_name, u.last_name, u.email, u.role, u.created_at,
            (SELECT CONCAT_WS(', ', city, country) FROM analytics_visitors v WHERE v.user_id = u.id ORDER BY v.last_at DESC LIMIT 1) AS place,
            (SELECT first_source FROM analytics_visitors v WHERE v.user_id = u.id ORDER BY v.first_at LIMIT 1) AS source,
            (SELECT MAX(last_at) FROM analytics_visitors v WHERE v.user_id = u.id) AS last_seen,
            (SELECT SUM(pageviews) FROM analytics_visitors v WHERE v.user_id = u.id) AS pages,
            (SELECT COUNT(*) FROM lessons l WHERE l.student_id = u.id) AS lessons
     FROM users u WHERE u.role <> 'admin' AND u.is_test = 0 AND u.deleted_at IS NULL ORDER BY u.created_at DESC LIMIT ?`,
    [limit],
  );
}

/** Fiche d'une personne : ses navigateurs, ses visites et tout son parcours. */
export async function personFile(opts: { visitorId?: string; userId?: string }) {
  let userId = opts.userId ?? null;
  if (!userId && opts.visitorId) {
    const [v] = await query<{ user_id: string | null }>("SELECT user_id FROM analytics_visitors WHERE id = ?", [opts.visitorId]);
    userId = v?.user_id ?? null;
  }
  const visitors = userId
    ? await query<Row>("SELECT * FROM analytics_visitors WHERE user_id = ? ORDER BY last_at DESC", [userId])
    : await query<Row>("SELECT * FROM analytics_visitors WHERE id = ?", [opts.visitorId ?? ""]);
  const ids = visitors.map((v) => String(v.id));
  const user = userId
    ? (
        await query<{ id: string; first_name: string; last_name: string; email: string; role: string; gender: string; created_at: Date; timezone: string }>(
          "SELECT id, first_name, last_name, email, role, gender, created_at, timezone FROM users WHERE id = ?",
          [userId],
        )
      )[0] ?? null
    : null;
  if (!ids.length && !user) return null;
  const marks = ids.length ? ids.map(() => "?").join(",") : "''";
  const visits = await query<{ id: string; started_at: Date; last_at: Date; source: string | null; campaign: string | null; landing: string | null; exit_path: string | null; pageviews: number; country: string | null; city: string | null; device: string | null }>(
    `SELECT id, started_at, last_at, source, campaign, landing, exit_path, pageviews, country, city, device FROM analytics_visits
     WHERE visitor_id IN (${marks}) ${userId ? "OR user_id = ?" : ""} ORDER BY started_at DESC LIMIT 60`,
    [...ids, ...(userId ? [userId] : [])],
  );
  const events = await query<{ visit_id: string | null; at: Date; type: string; path: string | null; label: string | null; value: string | null; duration_ms: number | null; scroll: number | null }>(
    `SELECT visit_id, at, type, path, label, value, duration_ms, scroll FROM analytics_events
     WHERE visitor_id IN (${marks}) ${userId ? "OR user_id = ?" : ""} ORDER BY at DESC LIMIT 3000`,
    [...ids, ...(userId ? [userId] : [])],
  );
  const lessons = userId
    ? await query<{ starts_at: Date; status: string; subject: string | null; teacher: string }>(
        `SELECT l.starts_at, l.status, l.subject, CONCAT(u.first_name, ' ', u.last_name) AS teacher
         FROM lessons l JOIN teacher_profiles t ON t.id = l.teacher_profile_id JOIN users u ON u.id = t.user_id
         WHERE l.student_id = ? ORDER BY l.starts_at DESC LIMIT 30`,
        [userId],
      )
    : [];
  const donations = userId
    ? await query<{ created_at: Date; amount_cents: number; currency: string; status: string; kind: string }>(
        "SELECT created_at, amount_cents, currency, status, kind FROM donations WHERE user_id = ? ORDER BY created_at DESC LIMIT 30",
        [userId],
      )
    : [];
  return { user, visitors, visits, events, lessons, donations };
}
