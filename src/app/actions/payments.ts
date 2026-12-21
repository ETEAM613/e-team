"use server";
import { trackAction } from "@/lib/server/analytics";
import { readTaxInfo, saveTaxInfo } from "@/lib/server/receipts";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { stripeEnabled } from "@/lib/server/stripe";
import { cardSetupUrl, chargeSponsor, donationCheckoutUrl, releaseFailedCharges } from "@/lib/server/payments";
import { asCurrency, BILLING_CYCLES, CURRENCIES, money, type BillingCycle } from "@/lib/engagement";
import type { FormState } from "./auth";

/** Ouvre la page sécurisée Stripe pour enregistrer (ou changer) sa carte. */
export async function startCardSetup() {
  const user = await requireUser("/mon-engagement");
  if (!stripeEnabled()) redirect("/mon-engagement?carte=bientot");
  redirect(await cardSetupUrl(user));
}

/** Rythme de prélèvement choisi par le parrain. */
export async function setBillingCycle(formData: FormData) {
  const user = await requireUser("/mon-engagement");
  const cycle = String(formData.get("cycle") ?? "") as BillingCycle;
  if (!BILLING_CYCLES.some((c) => c.value === cycle)) return;
  await execute("UPDATE users SET billing_cycle = ? WHERE id = ?", [cycle, user.id]);
  revalidatePath("/mon-engagement");
}

/** Monnaie dans laquelle le parrain est prélevé (euros, dollars ou shekels). */
export async function setCurrency(formData: FormData) {
  const user = await requireUser("/mon-engagement");
  const raw = String(formData.get("currency") ?? "");
  if (!CURRENCIES.some((c) => c.value === raw)) return;
  await execute("UPDATE users SET currency = ? WHERE id = ?", [asCurrency(raw), user.id]);
  revalidatePath("/mon-engagement");
}

/** Don libre depuis la page Cagnottes : redirige vers le paiement sécurisé Stripe. */
export async function startDonation(_: FormState, formData: FormData): Promise<FormState> {
  const amount = Math.round(Number(String(formData.get("amount") ?? "").replace(",", ".")) * 100);
  const monthly = formData.get("monthly") === "1";
  const name = String(formData.get("name") ?? "").trim().slice(0, 160);
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 190);
  const fundId = String(formData.get("fund") ?? "") || null;
  const anonymous = formData.get("anonymous") === "on";
  const currency = asCurrency(formData.get("currency"));
  const fields = { name, email };
  const max = currency === "ils" ? 20_000_000 : 5_000_000;
  if (!amount || amount < 100) return { error: `Le don minimum est de ${money(1, currency)}.`, field: "amount", fields };
  if (amount > max) return { error: `Pour un don de plus de ${money(max / 100, currency)}, contactez-nous directement.`, field: "amount", fields };
  if (name.length < 2) return { error: "Indiquez votre nom (il figurera sur le reçu fiscal).", field: "name", fields };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Indiquez une adresse e-mail valide pour recevoir votre reçu.", field: "email", fields };
  // Reçu fiscal (dons en euros) : coordonnées demandées une fois, gardées pour les dons suivants
  const wantsReceipt = currency === "eur" && formData.get("want_receipt") === "1";
  if (wantsReceipt) {
    const tax = readTaxInfo(formData);
    if ("error" in tax) return { error: tax.error, field: tax.field, fields };
    await saveTaxInfo(email, tax.info);
  }
  if (!stripeEnabled()) return { error: "Les dons en ligne ouvrent dans quelques jours. Merci de votre patience !", fields };

  let fundTitle: string | null = null;
  if (fundId) {
    const [f] = await query<{ title: string }>("SELECT title FROM funds WHERE id = ? AND active = 1", [fundId]);
    fundTitle = f?.title ?? null;
  }
  const user = await getCurrentUser();
  let url: string;
  try {
    url = await donationCheckoutUrl({ amountCents: amount, monthly, fundId: fundTitle ? fundId : null, fundTitle, name, email, anonymous, userId: user?.id ?? null, currency, noReceipt: !wantsReceipt });
  } catch (err) {
    console.error("[e-team] don :", err);
    return { error: "Le paiement n'a pas pu s'ouvrir. Réessayez dans un instant.", fields };
  }
  await trackAction(monthly ? "Don mensuel commencé (Stripe)" : "Don commencé (Stripe)", user?.id ?? null, `${amount / 100} ${currency}`);
  redirect(url);
}

/* ---------- Administration ---------- */

/** Prélève maintenant tout ce qui est dû par un parrain (sans attendre son rythme). */
export async function adminChargeNow(userId: string) {
  await requireAdmin();
  await chargeSponsor(userId, true);
  revalidatePath("/admin/paiements");
}

/** Relance un prélèvement échoué. */
export async function adminRetry(userId: string) {
  await requireAdmin();
  await releaseFailedCharges(userId);
  await chargeSponsor(userId, true);
  revalidatePath("/admin/paiements");
}
