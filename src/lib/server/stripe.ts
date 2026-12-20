import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Stripe, appelé directement par son API (pas de dépendance). Clés dans les variables d'environnement :
//   STRIPE_SECRET_KEY      (sk_test_… puis sk_live_…)
//   STRIPE_WEBHOOK_SECRET  (whsec_…, fourni par Stripe en créant le webhook)

export const stripeEnabled = () => !!process.env.STRIPE_SECRET_KEY;
export const stripeTestMode = () => (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_test_");

type Params = Record<string, string | number | boolean | null | undefined>;

/** Appel à l'API Stripe (paramètres « à plat » : "line_items[0][quantity]": 1). */
export async function stripe<T = Record<string, unknown>>(
  method: "GET" | "POST",
  path: string,
  params: Params = {},
  idempotencyKey?: string,
): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe non configuré");
  const body = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null) body.append(k, String(v));
  const url = `https://api.stripe.com/v1/${path}${method === "GET" && body.size ? `?${body}` : ""}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: method === "POST" ? body : undefined,
    cache: "no-store",
  });
  const json = (await res.json()) as T & { error?: { message?: string; code?: string; decline_code?: string } };
  if (!res.ok) {
    const e = new Error(json.error?.message ?? `Stripe ${res.status}`) as Error & { code?: string; raw?: unknown };
    e.code = json.error?.decline_code ?? json.error?.code;
    e.raw = json;
    throw e;
  }
  return json;
}

/** Vérifie la signature d'un webhook Stripe et renvoie l'événement. */
export function verifyWebhook(payload: string, header: string | null): { id: string; type: string; data: { object: Record<string, unknown> } } {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !header) throw new Error("Signature absente");
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = Number(parts.t);
  const signatures = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || Math.abs(Date.now() / 1000 - t) > 600) throw new Error("Horodatage invalide");
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  const ok = signatures.some((s) => s.length === expected.length && timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
  if (!ok) throw new Error("Signature invalide");
  return JSON.parse(payload);
}

/** « Visa •••• 4242 » */
export const cardLabel = (pm: { card?: { brand?: string; last4?: string } } | null | undefined) =>
  pm?.card ? `${(pm.card.brand ?? "carte").replace(/^\w/, (c) => c.toUpperCase())} •••• ${pm.card.last4}` : null;
