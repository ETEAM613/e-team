"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, requireAdmin, requireUser } from "@/lib/server/auth";
import { stripeEnabled } from "@/lib/server/stripe";
import { cardSetupUrl, chargeSponsor, donationCheckoutUrl, releaseFailedCharges } from "@/lib/server/payments";
import { TOO_MANY, tooMany, tooManyFromHere } from "@/lib/server/limits";
import { openDonation, saveCurrency, saveCycle } from "@/lib/server/sponsoring";
import type { FormState } from "./auth";

/** Ouvre la page sécurisée Stripe pour enregistrer (ou changer) sa carte. */
export async function startCardSetup() {
  const user = await requireUser("/mon-engagement");
  if (!stripeEnabled()) redirect("/mon-engagement?carte=bientot");
  redirect(await cardSetupUrl(user));
}

/** Rythme de prélèvement choisi par le parrain. */
export async function setBillingCycle(formData: FormData) {
  await saveCycle((await requireUser("/mon-engagement")).id, String(formData.get("cycle") ?? ""));
  revalidatePath("/mon-engagement");
}

/** Monnaie dans laquelle le parrain est prélevé (euros, dollars ou shekels). */
export async function setCurrency(formData: FormData) {
  await saveCurrency((await requireUser("/mon-engagement")).id, String(formData.get("currency") ?? ""));
  revalidatePath("/mon-engagement");
}

/** Don libre depuis la page Cagnottes : redirige vers le paiement sécurisé Stripe. */
export async function startDonation(_: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  // Évite qu'un robot essaie des cartes volées en rafale
  if (tooMany(`don:${user?.id ?? String(formData.get("email") ?? "").trim().toLowerCase()}`, 10) || (await tooManyFromHere("don", 15))) return { error: TOO_MANY };
  const r = await openDonation(formData, user?.id ?? null, (d) => donationCheckoutUrl(d));
  if ("code" in r) return { error: r.error, field: r.field, fields: { name: String(formData.get("name") ?? "").trim(), email: String(formData.get("email") ?? "").trim() } };
  redirect(r.pay);
}

/* ---------- Administration ---------- */

/** Prélève maintenant tout ce qui est dû par un parrain (sans attendre son rythme). */
export async function adminChargeNow(userId: string) {
  await requireAdmin();
  await chargeSponsor(userId, true);
  revalidatePath("/admin", "layout");
}

/** Relance un prélèvement échoué. */
export async function adminRetry(userId: string) {
  await requireAdmin();
  await releaseFailedCharges(userId);
  await chargeSponsor(userId, true);
  revalidatePath("/admin", "layout");
}
