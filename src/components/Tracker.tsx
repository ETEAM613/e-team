"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { CLARITY_ID } from "@/lib/analytics-config";

// Suivi de fréquentation : pages vues, temps passé, défilement, clics, filtres choisis.
// Rien de ce que la personne tape (mots de passe, messages…) n'est envoyé : seulement les choix de listes
// et le texte des boutons cliqués.

type Ev = { t: string; p?: string; l?: string; v?: string; d?: number; sc?: number };

const VISIT_GAP = 30 * 60_000; // une nouvelle visite commence après 30 min sans activité

// Pages dont l'adresse contient un code personnel : Clarity n'y est jamais chargé
const SECRET = /^\/(reinitialiser|recu|recu-fiscal|paiement)(\/|$)/;

function uuid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function store(key: string, value?: string) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    /* navigation privée */
  }
  return value ?? null;
}

function setCookie(name: string, value: string, maxAge: number) {
  document.cookie = `${name}=${value}; path=/; max-age=${maxAge}; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
}

/** Identifiants du navigateur (visiteur) et de la visite en cours. */
function ids() {
  let v = store("et_vid");
  if (!v) v = store("et_vid", uuid());
  const now = Date.now();
  let s = store("et_sid");
  const last = Number(store("et_last") ?? 0);
  let fresh = false;
  if (!s || now - last > VISIT_GAP) {
    s = store("et_sid", uuid());
    fresh = true;
  }
  store("et_last", String(now));
  // Aussi en cookie : le serveur relie ainsi les inscriptions, réservations et dons au parcours
  setCookie("et_vid", v!, 400 * 24 * 3600);
  setCookie("et_sid", s!, 2 * 3600);
  return { v: v!, s: s!, fresh };
}

const text = (el: Element) => (el.getAttribute("aria-label") || (el as HTMLElement).innerText || el.getAttribute("title") || "").replace(/\s+/g, " ").trim().slice(0, 120);

// État du suivi (un seul par onglet)
const st: { queue: Ev[]; page: { p: string; start: number; sc: number; sent?: boolean } | null; meta: { r?: string; q?: string }; skip: boolean } = {
  queue: [],
  page: null,
  meta: {},
  skip: true,
};

/** Envoi groupé (sendBeacon : part même quand la personne ferme la page). */
function flush() {
  if (st.skip || !st.queue.length) return;
  const { v, s, fresh } = ids();
  const body = JSON.stringify({
    v,
    s,
    e: st.queue.splice(0),
    ...(fresh || st.meta.r !== undefined ? st.meta : {}),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    lang: navigator.language,
  });
  st.meta = {};
  const blob = new Blob([body], { type: "text/plain" });
  if (!navigator.sendBeacon?.("/api/t", blob)) fetch("/api/t", { method: "POST", body, keepalive: true }).catch(() => {});
}

/** Fin de la page en cours : temps passé et défilement. */
function leave() {
  const cur = st.page;
  if (!cur) return;
  st.queue.push({ t: "leave", p: cur.p, d: Date.now() - cur.start, sc: cur.sc });
  st.page = null;
}

export default function Tracker({ skip, userId, role }: { skip: boolean; userId: string | null; role: string | null }) {
  const pathname = usePathname();

  // Page vue à chaque changement de page
  useEffect(() => {
    st.skip = skip;
    if (skip) return;
    const p = location.pathname + location.search;
    // Même page relancée tout de suite (rechargement interne) : on ne la compte pas deux fois
    if (st.page?.p === p && Date.now() - st.page.start < 2000) return;
    leave();
    const first = !sessionStorage.getItem("et_seen");
    if (first) {
      sessionStorage.setItem("et_seen", "1");
      st.meta = { r: document.referrer || "", q: location.search };
    }
    st.page = { p, start: Date.now(), sc: 0 };
    // Le titre de la page est prêt un peu après le changement d'adresse
    const t = setTimeout(() => {
      if (st.page?.p === p) st.page.sent = true;
      st.queue.push({ t: "page", p, l: document.title });
      flush();
    }, 300);
    return () => {
      clearTimeout(t);
      // Page quittée avant l'envoi : on la compte quand même
      if (st.page?.p === p && !st.page.sent) {
        st.page.sent = true;
        st.queue.push({ t: "page", p, l: document.title });
      }
    };
  }, [pathname, skip]);

  // Clics, filtres, envois de formulaires, défilement, départ
  useEffect(() => {
    if (skip) return;
    const here = () => location.pathname + location.search;
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest("a,button,[role=button],summary");
      if (!el) return;
      const href = el.getAttribute("href") ?? undefined;
      st.queue.push({ t: "click", p: here(), l: text(el) || href || el.tagName.toLowerCase(), v: href });
      if (href && (href.startsWith("http") || href.startsWith("tel:") || href.startsWith("mailto:"))) flush();
    };
    const onChange = (e: Event) => {
      const el = e.target as HTMLInputElement | HTMLSelectElement;
      if (el instanceof HTMLSelectElement) {
        const label = el.closest("label")?.querySelector("span")?.textContent?.trim() || el.name || "Liste";
        st.queue.push({ t: "filter", p: here(), l: label.slice(0, 120), v: el.selectedOptions[0]?.text?.slice(0, 120) || el.value });
      } else if (el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox") && el.name !== "terms") {
        const label = el.closest("label")?.textContent?.replace(/\s+/g, " ").trim() || el.name;
        st.queue.push({ t: "filter", p: here(), l: (el.name || "Choix").slice(0, 120), v: `${el.checked ? "" : "décoché : "}${label}`.slice(0, 120) });
      }
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      const btn = e.submitter ?? form.querySelector("button[type=submit],button:not([type])");
      st.queue.push({ t: "submit", p: here(), l: (btn ? text(btn) : "") || "Formulaire envoyé" });
      flush();
    };
    const onScroll = () => {
      const cur = st.page;
      if (!cur) return;
      const h = document.documentElement.scrollHeight - innerHeight;
      const pct = h > 0 ? Math.round((scrollY / h) * 100) : 100;
      if (pct > cur.sc) cur.sc = Math.min(pct, 100);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        leave();
        flush();
      } else if (!st.page) {
        st.page = { p: here(), start: Date.now(), sc: 0 };
      }
    };
    const timer = setInterval(() => flush(), 15_000);
    document.addEventListener("click", onClick, true);
    document.addEventListener("change", onChange, true);
    document.addEventListener("submit", onSubmit, true);
    addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(timer);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("change", onChange, true);
      document.removeEventListener("submit", onSubmit, true);
      removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [skip]);

  // Microsoft Clarity : enregistrement des visites et cartes de clics
  useEffect(() => {
    if (skip || !CLARITY_ID) return;
    const w = window as unknown as { clarity?: ((...a: unknown[]) => void) & { q?: unknown[] } };
    if (SECRET.test(pathname)) {
      w.clarity?.("stop");
      return;
    }
    if (!w.clarity) {
      const c = function (...a: unknown[]) {
        (c.q = c.q || []).push(a);
      } as ((...a: unknown[]) => void) & { q?: unknown[] };
      w.clarity = c;
      const s = document.createElement("script");
      s.async = true;
      s.src = `https://www.clarity.ms/tag/${CLARITY_ID}`;
      document.head.appendChild(s);
    }
    if (userId) {
      w.clarity!("identify", userId);
      if (role) w.clarity!("set", "role", role);
    }
  }, [skip, userId, role, pathname]);

  return null;
}
