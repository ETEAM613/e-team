import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

// Stripe, appelé directement par son API (pas de dépendance). Clés dans les variables d'environnement :
//   STRIPE_SECRET_KEY      (sk_test_… puis sk_live_…)
//   STRIPE_PUBLISHABLE_KEY (pk_test_… ou pk_live_…, publique : elle sert à payer sans quitter le site ni l'application mobile)
//   STRIPE_WEBHOOK_SECRET  (whsec_…, fourni par Stripe en créant le webhook)

// Une clé collée dans Hostinger peut contenir un espace ou un retour à la ligne invisible : on les retire.
const secretKey = () => (process.env.STRIPE_SECRET_KEY ?? "").replace(/\s+/g, "");
const webhookSecret = () => (process.env.STRIPE_WEBHOOK_SECRET ?? "").replace(/\s+/g, "");

export const stripeEnabled = () => !!secretKey();
export const stripeTestMode = () => /^(sk|rk)_test_/.test(secretKey());

/** Clé publique, donnée à l'application pour afficher le paiement. Vide si elle manque ou n'est pas du même mode que la clé secrète. */
export function publishableKey() {
  const key = (process.env.STRIPE_PUBLISHABLE_KEY ?? "").replace(/\s+/g, "");
  return stripeEnabled() && key.startsWith(stripeTestMode() ? "pk_test_" : "pk_live_") ? key : "";
}

/** Dernière erreur renvoyée par Stripe (affichée dans l'admin pour diagnostiquer). */
const g = globalThis as unknown as { __eteamStripeError?: { at: string; path: string; message: string } };
export const lastStripeError = () => g.__eteamStripeError ?? null;

/** Diagnostic de connexion pour l'admin : type de clé (jamais la clé) et réponse de Stripe. */
export async function stripeCheck(): Promise<{ ok: boolean; kind: string; message: string }> {
  const key = secretKey();
  const kind = key.slice(0, 8) + "… (" + key.length + " caractères)";
  if (!/^(sk|rk)_(live|test)_/.test(key)) return { ok: false, kind, message: "La clé ne commence pas par sk_live_ ou rk_live_ : ce n'est pas une clé secrète Stripe." };
  try {
    await stripe("GET", "customers", { limit: 1 });
    await stripe("GET", "checkout/sessions", { limit: 1 });
    return { ok: true, kind, message: "Connexion à Stripe réussie." };
  } catch (err) {
    return { ok: false, kind, message: (err as Error).message };
  }
}

type Params = Record<string, string | number | boolean | null | undefined>;

/** Appel à l'API Stripe (paramètres « à plat » : "line_items[0][quantity]": 1). */
export async function stripe<T = Record<string, unknown>>(
  method: "GET" | "POST",
  path: string,
  params: Params = {},
  idempotencyKey?: string,
  version?: string,
): Promise<T> {
  const key = secretKey();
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
      ...(version ? { "Stripe-Version": version } : {}),
    },
    body: method === "POST" ? body : undefined,
    cache: "no-store",
  });
  const json = (await res.json()) as T & { error?: { message?: string; code?: string; decline_code?: string } };
  if (!res.ok) {
    const e = new Error(json.error?.message ?? `Stripe ${res.status}`) as Error & { code?: string; raw?: unknown };
    e.code = json.error?.decline_code ?? json.error?.code;
    e.raw = json;
    g.__eteamStripeError = { at: new Date().toISOString(), path, message: e.message };
    throw e;
  }
  return json;
}

/** Vérifie la signature d'un webhook Stripe et renvoie l'événement. */
export function verifyWebhook(payload: string, header: string | null): { id: string; type: string; data: { object: Record<string, unknown> } } {
  const secret = webhookSecret();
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
