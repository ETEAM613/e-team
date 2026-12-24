import "server-only";
import { asCurrency, BILLING_CYCLES, CURRENCIES, money, tierOf, type Currency } from "@/lib/engagement";
import { dedicationText } from "@/lib/dedication";
import { trackAction } from "./analytics";
import type { CurrentUser } from "./auth";
import { execute, query } from "./db";
import { adminEmails, notify, siteUrl } from "./mail";
import { pushTeam } from "./push-team";
import type { NewDonation } from "./payments";
import { readTaxInfo, saveTaxInfo } from "./receipts";
import { stripeEnabled } from "./stripe";

// Engagement de l'élève (parrainer / être parrainé) et dons : mêmes règles pour le site et pour l'application mobile.

export type FieldFail = { code: string; error: string; field?: string };

export type Donation = { id: string; amount_cents: number; currency: Currency; status: string; period: string | null; kind: string; created_at: Date; error: string | null };
export const donationsOf = (userId: string) =>
  query<Donation>("SELECT id, amount_cents, currency, status, period, kind, created_at, error FROM donations WHERE user_id = ? ORDER BY created_at DESC LIMIT 24", [userId]);

/**
 * « Je parraine » : niveau ×1 à ×5. `cycle` et `currency` à null gardent le choix actuel.
 * La première fois, `card` est ce qu'il faut ouvrir pour enregistrer la carte, sans aucun débit (la page Stripe sur le site).
 */
export async function becomeSponsor<T>(
  user: CurrentUser,
  p: { tier: number; cycle: string | null; currency: string | null },
  openCard: (user: CurrentUser) => Promise<T>,
): Promise<{ tier: string; changed: boolean; hasCard: boolean; card: T | null } | FieldFail> {
  const tier = tierOf(p.tier);
  if (!tier) return { code: "tier", error: "Choisissez votre niveau de parrainage.", field: "tier" };
  if (p.cycle !== null && !BILLING_CYCLES.some((c) => c.value === p.cycle)) return { code: "cycle", error: "Choisissez quand vous souhaitez être prélevé.", field: "cycle" };
  const currency = p.currency === null ? null : asCurrency(p.currency);
  const [before] = await query<{ engagement: string; card_label: string | null }>("SELECT engagement, card_label FROM users WHERE id = ?", [user.id]);
  const changed = before?.engagement === "sponsor";
  // Un élève parrainé qui devient parrain : les cours déjà suivis gratuitement ne sont pas prélevés
  await execute(
    "UPDATE users SET engagement = 'sponsor', sponsor_tier = ?, billing_cycle = COALESCE(?, billing_cycle), currency = COALESCE(?, currency), engagement_at = IF(?, UTC_TIMESTAMP(), COALESCE(engagement_at, UTC_TIMESTAMP())), plan_kind = IF(plan_kind = 'paused', 'paused', NULL) WHERE id = ?",
    [tier.level, p.cycle, currency, before?.engagement === "sponsored" ? 1 : 0, user.id],
  );
  if (!changed) pushTeam("Nouveau parrain", `/admin/personnes/${user.id}`, { body: `${user.firstName} ${user.lastName}, niveau ${tier.name}`, test: user.isTest });
  const done = { tier: tier.name, changed, hasCard: !!before?.card_label, card: null };
  // Changement de niveau, ou carte déjà connue : rien à ouvrir chez Stripe
  if (changed || done.hasCard || !stripeEnabled()) return done;
  try {
    return { ...done, card: await openCard(user) };
  } catch (err) {
    console.error("[e-team] carte :", err);
    return { code: "card_page", error: "Votre niveau est enregistré, mais la page de carte bancaire n'a pas pu s'ouvrir. Réessayez avec le bouton « Enregistrer ma carte »." };
  }
}

export const SITUATIONS = [
  { value: "etudiant", label: "Je suis étudiant(e)" },
  { value: "difficultes", label: "J'ai des difficultés financières" },
  { value: "autre", label: "Autre" },
];

/** « Je me fais parrainer » : demande examinée par l'équipe. */
export async function askSponsorship(user: CurrentUser, p: { situation: string; message: string; phone: string }): Promise<{ ok: true } | FieldFail> {
  const message = p.message.trim().slice(0, 2000);
  const phone = p.phone.replace(/[^\d+ ]/g, "").slice(0, 25);
  if (!SITUATIONS.some((s) => s.value === p.situation)) return { code: "situation", error: "Indiquez votre situation.", field: "situation" };
  if (message.length < 20) return { code: "situation_text", error: "Expliquez votre situation en quelques mots (20 caractères minimum).", field: "message" };
  // L'équipe appelle chaque personne qui demande un parrainage
  if (phone.replace(/\D/g, "").length < 8) return { code: "situation_phone", error: "Indiquez votre numéro de téléphone : l'équipe vous appelle pour votre demande.", field: "phone" };
  await execute("UPDATE users SET engagement = 'waiting', sponsor_request = ?, engagement_at = COALESCE(engagement_at, UTC_TIMESTAMP()), plan_kind = IF(plan_kind = 'paused', 'paused', NULL) WHERE id = ?", [
    JSON.stringify({ situation: p.situation, message, phone, at: new Date().toISOString() }),
    user.id,
  ]);
  pushTeam("Nouvelle demande de parrainage", "/admin/parrainage", { test: user.isTest });
  await notify(
    adminEmails(),
    "Nouvelle demande de parrainage",
    `${user.firstName} ${user.lastName} (${user.email}) demande à être parrainé(e).\n\nSituation : ${p.situation}\n« ${message} »\nTéléphone : ${phone}\n\nÀ traiter ici :\n${siteUrl()}/admin/personnes/${user.id}`,
  );
  await trackAction("Demande de parrainage", user.id);
  return { ok: true };
}

/** Rythme de prélèvement du parrain. */
export async function saveCycle(userId: string, cycle: string) {
  if (BILLING_CYCLES.some((c) => c.value === cycle)) await execute("UPDATE users SET billing_cycle = ? WHERE id = ?", [cycle, userId]);
}

/** Monnaie dans laquelle le parrain est prélevé. */
export async function saveCurrency(userId: string, currency: string) {
  if (CURRENCIES.some((c) => c.value === currency)) await execute("UPDATE users SET currency = ? WHERE id = ?", [currency, userId]);
}

/** Monnaie proposée d'abord pour un don, selon le pays (la personne peut toujours changer). */
export const usualCurrency = (tz?: string | null): Currency => (tz === "Asia/Jerusalem" ? "ils" : tz?.startsWith("America/") ? "usd" : "eur");

/** Don libre : vérifie le formulaire et renvoie ce qu'il faut ouvrir pour payer (la page Stripe sur le site). */
export async function openDonation<T>(
  form: FormData,
  userId: string | null,
  openPay: (d: NewDonation) => Promise<T>,
): Promise<{ pay: T } | FieldFail> {
  const text = (k: string) => String(form.get(k) ?? "").trim();
  const amount = Math.round(Number(text("amount").replace(",", ".")) * 100);
  const monthly = text("monthly") === "1";
  const name = text("name").slice(0, 160);
  const email = text("email").toLowerCase().slice(0, 190);
  const fundId = text("fund") || null;
  const currency = asCurrency(form.get("currency"));
  const max = currency === "ils" ? 20_000_000 : 5_000_000;
  if (!amount || amount < 100) return { code: "gift_min", error: `Le don minimum est de ${money(1, currency)}.`, field: "amount" };
  if (amount > max) return { code: "gift_max", error: `Pour un don de plus de ${money(max / 100, currency)}, contactez-nous directement.`, field: "amount" };
  if (name.length < 2) return { code: "gift_name", error: "Indiquez votre nom (il figurera sur le reçu fiscal).", field: "name" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { code: "gift_email", error: "Indiquez une adresse e-mail valide pour recevoir votre reçu.", field: "email" };
  // Reçu fiscal (dons en euros) : coordonnées demandées une fois, gardées pour les dons suivants
  const wantsReceipt = currency === "eur" && text("want_receipt") === "1";
  if (wantsReceipt) {
    const tax = readTaxInfo(form);
    if ("error" in tax) return { code: tax.field, ...tax };
    await saveTaxInfo(email, tax.info);
  }
  if (!stripeEnabled()) return { code: "gift_soon", error: "Les dons en ligne ouvrent dans quelques jours. Merci de votre patience !" };

  const [fund] = fundId ? await query<{ title: string }>("SELECT title FROM funds WHERE id = ? AND active = 1", [fundId]) : [];
  let pay: T;
  try {
    pay = await openPay({ amountCents: amount, monthly, fundId: fund ? fundId : null, fundTitle: fund?.title ?? null, name, email, anonymous: text("anonymous") === "on", userId, currency, noReceipt: !wantsReceipt, dedication: dedicationText(text("dedication_kind"), text("dedication")) });
  } catch (err) {
    console.error("[e-team] don :", err);
    return { code: "gift_page", error: "Le paiement n'a pas pu s'ouvrir. Réessayez dans un instant." };
  }
  await trackAction(monthly ? "Don mensuel commencé (Stripe)" : "Don commencé (Stripe)", userId, `${amount / 100} ${currency}`);
  return { pay };
}
