import { cookies, headers } from "next/headers";
import { execute, query } from "./db";

// Statistiques de fréquentation maison (réservées à l'administration).
// - Un « visiteur » = un navigateur (identifiant aléatoire gardé dans le navigateur).
// - Une « visite » = une suite de pages sans pause de plus de 30 minutes.
// - L'adresse IP sert seulement à trouver le pays et la ville : elle n'est jamais enregistrée.
// - Tout est effacé automatiquement après 13 mois (recommandation CNIL).

export const VISITOR_COOKIE = "et_vid";
export const VISIT_COOKIE = "et_sid";
const ID = /^[0-9a-f-]{36}$/i;

export type ClientEvent = {
  t: "page" | "leave" | "click" | "filter" | "submit";
  p?: string; // chemin de la page
  l?: string; // libellé (titre de la page, texte du bouton…)
  v?: string; // valeur (lien, choix du filtre…)
  d?: number; // temps passé (ms)
  sc?: number; // défilement max (%)
};

export type ClientBatch = {
  v: string; // visiteur
  s: string; // visite
  r?: string; // page d'où vient la personne (référent)
  q?: string; // paramètres utm de la première page
  tz?: string;
  lang?: string;
  e: ClientEvent[];
};

const cut = (s: unknown, n = 300) => (typeof s === "string" && s ? s.slice(0, n) : null);

/* ---------- Appareil, navigateur ---------- */

export function isBot(ua: string) {
  return !ua || /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp\/|curl|wget|python|node-fetch|axios|monitor/i.test(ua);
}

export function parseUa(ua: string) {
  const device = /ipad|tablet|(android(?!.*mobile))/i.test(ua) ? "Tablette" : /mobi|iphone|android/i.test(ua) ? "Téléphone" : "Ordinateur";
  const os = /iphone|ipad|ipod/i.test(ua)
    ? "iOS"
    : /android/i.test(ua)
      ? "Android"
      : /windows/i.test(ua)
        ? "Windows"
        : /mac os/i.test(ua)
          ? "Mac"
          : /linux/i.test(ua)
            ? "Linux"
            : "Autre";
  const browser = /instagram/i.test(ua)
    ? "Instagram"
    : /fban|fbav/i.test(ua)
      ? "Facebook"
      : /edg\//i.test(ua)
        ? "Edge"
        : /samsungbrowser/i.test(ua)
          ? "Samsung"
          : /opr\/|opera/i.test(ua)
            ? "Opera"
            : /firefox|fxios/i.test(ua)
              ? "Firefox"
              : /chrome|crios/i.test(ua)
                ? "Chrome"
                : /safari/i.test(ua)
                  ? "Safari"
                  : "Autre";
  return { device, os, browser };
}

/* ---------- D'où vient la personne ---------- */

export function sourceOf(referrer: string | null, utm: string | null, ua: string, ownHost: string) {
  const params = new URLSearchParams(utm ?? "");
  const utmSource = params.get("utm_source");
  if (utmSource) return { source: utmSource.slice(0, 60), campaign: cut(params.get("utm_campaign"), 120) };
  if (/instagram/i.test(ua)) return { source: "Instagram", campaign: null };
  if (/fban|fbav/i.test(ua)) return { source: "Facebook", campaign: null };
  if (!referrer) return { source: "Direct / WhatsApp", campaign: null };
  let host = "";
  try {
    host = new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return { source: "Autre", campaign: null };
  }
  if (host === ownHost.replace(/^www\./, "")) return { source: "Interne", campaign: null };
  const known: [RegExp, string][] = [
    [/google\./, "Google"],
    [/bing\./, "Bing"],
    [/yahoo\./, "Yahoo"],
    [/duckduckgo/, "DuckDuckGo"],
    [/qwant/, "Qwant"],
    [/whatsapp|wa\.me/, "WhatsApp"],
    [/facebook|fb\.com|fb\.me/, "Facebook"],
    [/instagram/, "Instagram"],
    [/youtube|youtu\.be/, "YouTube"],
    [/t\.co$|twitter|x\.com/, "X (Twitter)"],
    [/linkedin|lnkd/, "LinkedIn"],
    [/tiktok/, "TikTok"],
    [/telegram|t\.me/, "Telegram"],
    [/mail\.|outlook|gmail/, "E-mail"],
    [/chatgpt|openai|perplexity|claude\.ai/, "Assistant IA"],
  ];
  for (const [re, name] of known) if (re.test(host)) return { source: name, campaign: null };
  return { source: host.slice(0, 60), campaign: null };
}

/* ---------- Pays et ville (à partir de l'adresse IP, jamais enregistrée) ---------- */

type Geo = { country: string | null; countryCode: string | null; region: string | null; city: string | null };
const geoCache = new Map<string, { at: number; geo: Geo }>();
const NO_GEO: Geo = { country: null, countryCode: null, region: null, city: null };

function clientIp(h: Headers) {
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || h.get("x-real-ip") || h.get("cf-connecting-ip") || "";
}

function isPrivateIp(ip: string) {
  return !ip || ip === "::1" || ip.startsWith("127.") || ip.startsWith("10.") || ip.startsWith("192.168.") || /^172\.(1[6-9]|2\d|3[01])\./.test(ip) || ip.startsWith("::ffff:127.");
}

async function fetchJson(url: string) {
  const res = await fetch(url, { signal: AbortSignal.timeout(2500), cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as Record<string, unknown>;
}

export async function geoOf(h: Headers): Promise<Geo> {
  // Certains hébergeurs donnent directement le pays
  const headerCountry = h.get("cf-ipcountry") || h.get("x-vercel-ip-country") || h.get("x-country-code");
  const ip = clientIp(h);
  if (isPrivateIp(ip)) return headerCountry ? { ...NO_GEO, countryCode: headerCountry } : { ...NO_GEO, country: "Local (test)" };
  const hit = geoCache.get(ip);
  if (hit && Date.now() - hit.at < 24 * 3600_000) return hit.geo;
  let geo = NO_GEO;
  try {
    const j = await fetchJson(`https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,country_code,region,city&lang=fr`);
    if (j.success) geo = { country: cut(j.country, 80), countryCode: cut(j.country_code, 2), region: cut(j.region, 100), city: cut(j.city, 100) };
  } catch {
    /* on essaie le second service */
  }
  if (!geo.country) {
    try {
      const j = await fetchJson(`http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,country,countryCode,regionName,city&lang=fr`);
      if (j.status === "success") geo = { country: cut(j.country, 80), countryCode: cut(j.countryCode, 2), region: cut(j.regionName, 100), city: cut(j.city, 100) };
    } catch {
      /* pays inconnu */
    }
  }
  if (geoCache.size > 5000) geoCache.clear();
  geoCache.set(ip, { at: Date.now(), geo });
  return geo;
}

/* ---------- Enregistrement ---------- */

/** Enlève les paramètres de l'adresse (jetons, e-mails…) sauf ceux utiles à l'analyse. */
export function cleanPath(p: unknown) {
  if (typeof p !== "string" || !p.startsWith("/")) return null;
  const [path, qs] = p.split("?");
  const keep = new URLSearchParams();
  const params = new URLSearchParams(qs ?? "");
  for (const k of ["matiere", "utm_source", "utm_campaign"]) {
    const v = params.get(k);
    if (v) keep.set(k, v);
  }
  const s = keep.toString();
  return (path + (s ? `?${s}` : "")).slice(0, 300);
}

export async function recordBatch(b: ClientBatch, userId: string | null) {
  const h = await headers();
  const ua = h.get("user-agent") ?? "";
  if (isBot(ua) || !ID.test(b.v) || !ID.test(b.s) || !Array.isArray(b.e)) return;
  const events = b.e.slice(0, 50);
  const host = h.get("host") ?? "";

  // Visiteur : créé au premier passage
  const [visitor] = await query<{ id: string; user_id: string | null }>("SELECT id, user_id FROM analytics_visitors WHERE id = ?", [b.v]);
  // Visite : créée à la première page
  const [visit] = await query<{ id: string }>("SELECT id FROM analytics_visits WHERE id = ?", [b.s]);

  if (!visitor || !visit) {
    const geo = await geoOf(h);
    const { device, os, browser } = parseUa(ua);
    const firstPage = cleanPath(events.find((e) => e.t === "page")?.p) ?? null;
    const { source, campaign } = sourceOf(cut(b.r), cut(b.q, 500), ua, host);
    if (!visitor) {
      await execute(
        `INSERT IGNORE INTO analytics_visitors (id, user_id, country, country_code, region, city, timezone, lang, device, os, browser, first_source, first_referrer, first_landing)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [b.v, userId, geo.country, geo.countryCode, geo.region, geo.city, cut(b.tz, 64), cut(b.lang, 20), device, os, browser, source, cut(b.r), firstPage],
      );
    }
    if (!visit) {
      await execute(
        `INSERT IGNORE INTO analytics_visits (id, visitor_id, user_id, source, referrer, campaign, landing, exit_path, country, city, device)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [b.s, b.v, userId, source === "Interne" ? "Direct / WhatsApp" : source, cut(b.r), campaign, firstPage, firstPage, geo.country, geo.city, device],
      );
      await execute("UPDATE analytics_visitors SET visits = visits + 1 WHERE id = ?", [b.v]);
    }
  }
  // La personne s'est connectée : on rattache tout son historique (même d'avant l'inscription) à son compte
  if (userId && visitor?.user_id !== userId) {
    await execute("UPDATE analytics_visitors SET user_id = ? WHERE id = ?", [userId, b.v]);
    await execute("UPDATE analytics_visits SET user_id = ? WHERE visitor_id = ? AND user_id IS NULL", [userId, b.v]);
    await execute("UPDATE analytics_events SET user_id = ? WHERE visitor_id = ? AND user_id IS NULL", [userId, b.v]);
  }

  let pages = 0;
  let firstPath: string | null = null;
  let lastPath: string | null = null;
  for (const e of events) {
    const path = cleanPath(e.p);
    if (e.t === "leave") {
      // Temps passé et défilement : ajoutés à la dernière vue de cette page
      const d = Math.max(0, Math.min(Number(e.d) || 0, 3 * 3600_000));
      const sc = Math.max(0, Math.min(Math.round(Number(e.sc) || 0), 100));
      await execute(
        "UPDATE analytics_events SET duration_ms = ?, scroll = ? WHERE visit_id = ? AND type = 'page' AND path = ? ORDER BY id DESC LIMIT 1",
        [d, sc, b.s, path],
      );
      continue;
    }
    if (!["page", "click", "filter", "submit"].includes(e.t)) continue;
    await execute("INSERT INTO analytics_events (visit_id, visitor_id, user_id, type, path, label, value) VALUES (?, ?, ?, ?, ?, ?, ?)", [
      b.s,
      b.v,
      userId,
      e.t,
      path,
      cut(e.l),
      cut(e.v),
    ]);
    if (e.t === "page") {
      pages++;
      firstPath ??= path;
      lastPath = path;
    }
  }
  await execute(
    `UPDATE analytics_visits SET last_at = CURRENT_TIMESTAMP, pageviews = pageviews + ?, landing = COALESCE(landing, ?), exit_path = COALESCE(?, exit_path) WHERE id = ?`,
    [pages, firstPath, lastPath, b.s],
  );
  await execute("UPDATE analytics_visitors SET last_at = CURRENT_TIMESTAMP, pageviews = pageviews + ?, first_landing = COALESCE(first_landing, ?) WHERE id = ?", [pages, firstPath, b.v]);
}

/**
 * Action importante faite sur le site (inscription, réservation, don…), enregistrée côté serveur
 * dans le parcours de la personne. Ne bloque jamais l'action si l'enregistrement échoue.
 */
export async function trackAction(label: string, userId: string | null, value?: string) {
  try {
    // L'équipe e-team (admin) n'est pas comptée
    if (userId && (await query<{ role: string }>("SELECT role FROM users WHERE id = ?", [userId]))[0]?.role === "admin") return;
    const jar = await cookies();
    const vid = jar.get(VISITOR_COOKIE)?.value;
    const sid = jar.get(VISIT_COOKIE)?.value;
    await execute("INSERT INTO analytics_events (visit_id, visitor_id, user_id, type, label, value) VALUES (?, ?, ?, 'action', ?, ?)", [
      sid && ID.test(sid) ? sid : null,
      vid && ID.test(vid) ? vid : null,
      userId,
      label.slice(0, 300),
      value ? value.slice(0, 300) : null,
    ]);
    if (userId && vid && ID.test(vid)) await execute("UPDATE analytics_visitors SET user_id = ? WHERE id = ? AND user_id IS NULL", [userId, vid]);
  } catch (err) {
    console.error("[e-team] statistiques :", err);
  }
}

/** Effacement automatique des données de plus de 13 mois. */
export async function purgeOldAnalytics() {
  await execute("DELETE FROM analytics_events WHERE at < UTC_TIMESTAMP() - INTERVAL 13 MONTH");
  await execute("DELETE FROM analytics_visits WHERE started_at < UTC_TIMESTAMP() - INTERVAL 13 MONTH");
  await execute("DELETE FROM analytics_visitors WHERE last_at < UTC_TIMESTAMP() - INTERVAL 13 MONTH");
}
