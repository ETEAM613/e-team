"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { stripeEnabled } from "@/lib/server/stripe";
import { cardSetupUrl, chargeSponsor, donationCheckoutUrl, releaseFailedCharges } from "@/lib/server/payments";
import { BILLING_CYCLES, type BillingCycle } from "@/lib/engagement";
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

/** Don libre depuis la page Cagnottes : redirige vers le paiement sécurisé Stripe. */
export async function startDonation(_: FormState, formData: FormData): Promise<FormState> {
  const amount = Math.round(Number(String(formData.get("amount") ?? "").replace(",", ".")) * 100);
  const monthly = formData.get("monthly") === "1";
  const name = String(formData.get("name") ?? "").trim().slice(0, 160);
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 190);
  const fundId = String(formData.get("fund") ?? "") || null;
  const anonymous = formData.get("anonymous") === "on";
  const fields = { name, email };
  if (!amount || amount < 100) return { error: "Le don minimum est de 1 €.", field: "amount", fields };
  if (amount > 5_000_000) return { error: "Pour un don de plus de 50 000 €, contactez-nous directement.", field: "amount", fields };
  if (name.length < 2) return { error: "Indiquez votre nom (il figurera sur le reçu fiscal).", field: "name", fields };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Indiquez une adresse e-mail valide pour recevoir votre reçu.", field: "email", fields };
  if (!stripeEnabled()) return { error: "Les dons en ligne ouvrent dans quelques jours. Merci de votre patience !", fields };

  let fundTitle: string | null = null;
  if (fundId) {
    const [f] = await query<{ title: string }>("SELECT title FROM funds WHERE id = ? AND active = 1", [fundId]);
    fundTitle = f?.title ?? null;
  }
  const user = await getCurrentUser();
  let url: string;
  try {
    url = await donationCheckoutUrl({ amountCents: amount, monthly, fundId: fundTitle ? fundId : null, fundTitle, name, email, anonymous, userId: user?.id ?? null });
  } catch (err) {
    console.error("[e-team] don :", err);
    return { error: "Le paiement n'a pas pu s'ouvrir. Réessayez dans un instant.", fields };
  }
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
