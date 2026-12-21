"use server";
import { trackAction } from "@/lib/server/analytics";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { adminEmails, notify, siteUrl } from "@/lib/server/mail";
import { asCurrency, BILLING_CYCLES, formatHours, tierOf } from "@/lib/engagement";
import { redirect } from "next/navigation";
import { stripeEnabled } from "@/lib/server/stripe";
import { cardSetupUrl } from "@/lib/server/payments";
import type { FormState } from "./auth";

/* ---------- Élève ---------- */

/** « Je parraine » : niveau ×1 à ×5. (L'enregistrement de la carte et le prélèvement mensuel arrivent avec les paiements.) */
export async function chooseSponsor(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/mon-engagement");
  const tier = tierOf(Number(formData.get("tier")));
  if (!tier) return { error: "Choisissez votre niveau de parrainage.", field: "tier" };
  const rawCycle = formData.get("cycle");
  const cycle = rawCycle === null ? null : String(rawCycle);
  if (cycle !== null && !BILLING_CYCLES.some((c) => c.value === cycle)) return { error: "Choisissez quand vous souhaitez être prélevé.", field: "cycle" };
  const rawCurrency = formData.get("currency");
  const currency = rawCurrency === null ? null : asCurrency(rawCurrency);
  const [before] = await query<{ engagement: string; card_label: string | null }>("SELECT engagement, card_label FROM users WHERE id = ?", [user.id]);
  const wasSponsor = before?.engagement === "sponsor";
  await execute(
    "UPDATE users SET engagement = 'sponsor', sponsor_tier = ?, billing_cycle = COALESCE(?, billing_cycle), currency = COALESCE(?, currency), engagement_at = COALESCE(engagement_at, UTC_TIMESTAMP()) WHERE id = ?",
    [tier.level, cycle, currency, user.id],
  );
  revalidatePath("/", "layout");
  // Changement de niveau : on enregistre simplement, sans passer par Stripe.
  if (wasSponsor) {
    return { ok: `C'est noté : vous êtes maintenant parrain niveau ${tier.name}.${before?.card_label ? "" : " Pensez à enregistrer votre carte (bouton « Enregistrer ma carte » plus haut)."}` };
  }
  // Première fois : on enregistre la carte (empreinte bancaire, aucun débit)
  if (stripeEnabled()) {
    if (!before?.card_label) {
      let url: string | null = null;
      try {
        url = await cardSetupUrl(user);
      } catch (err) {
        console.error("[e-team] carte :", err);
        return { error: "Votre niveau est enregistré, mais la page de carte bancaire n'a pas pu s'ouvrir. Réessayez avec le bouton « Enregistrer ma carte »." };
      }
      redirect(url);
    }
  }
  return { ok: `Merci ! Vous êtes parrain niveau ${tier.name}. Vous pouvez de nouveau réserver vos cours.` };
}

/** « Je me fais parrainer » : demande examinée par l'équipe. */
export async function requestSponsorship(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/mon-engagement");
  const situation = String(formData.get("situation") ?? "");
  const message = String(formData.get("message") ?? "").trim().slice(0, 2000);
  const phone = String(formData.get("phone") ?? "").replace(/[^\d+ ]/g, "").slice(0, 25);
  if (!["etudiant", "difficultes", "autre"].includes(situation)) return { error: "Indiquez votre situation.", field: "situation" };
  if (message.length < 20) return { error: "Expliquez votre situation en quelques mots (20 caractères minimum).", field: "message" };

  await execute(
    "UPDATE users SET engagement = 'waiting', sponsor_request = ?, engagement_at = COALESCE(engagement_at, UTC_TIMESTAMP()) WHERE id = ?",
    [JSON.stringify({ situation, message, phone, at: new Date().toISOString() }), user.id],
  );
  await notify(
    adminEmails(),
    "Nouvelle demande de parrainage",
    `${user.firstName} ${user.lastName} (${user.email}) demande à être parrainé(e).\n\nSituation : ${situation}\n« ${message} »\n${phone ? `Téléphone : ${phone}\n` : ""}\nÀ traiter ici :\n${siteUrl()}/admin/parrainage`,
  );
  await trackAction("Demande de parrainage", user.id);
  revalidatePath("/", "layout");
  return { ok: "Votre demande est envoyée. L'équipe e-team vous répond rapidement (par e-mail ou par téléphone)." };
}

/* ---------- Administration ---------- */

/** Accorde (ou modifie) le nombre d'heures parrainées d'un élève. */
export async function grantHours(userId: string, formData: FormData) {
  await requireAdmin();
  const hours = Math.max(0, Math.min(500, Number(String(formData.get("hours") ?? "0").replace(",", "."))));
  const minutes = Math.round(hours * 2) * 30; // par demi-heures
  const [u] = await query<{ email: string; first_name: string; engagement: string }>("SELECT email, first_name, engagement FROM users WHERE id = ?", [userId]);
  if (!u) return;
  await execute("UPDATE users SET engagement = 'sponsored', sponsored_minutes = ? WHERE id = ?", [minutes, userId]);
  if (u.engagement === "waiting" && minutes > 0) {
    await notify(
      u.email,
      "Votre parrainage est accepté",
      `Bonjour ${u.first_name},\n\nBonne nouvelle : grâce à nos donateurs, ${formatHours(minutes)} d'étude vous sont offertes.\n\nRéservez votre prochain cours ici :\n${siteUrl()}/enseignants\n\nL'équipe e-team`,
    );
  }
  revalidatePath("/admin/parrainage");
}

/** Refuse une demande : l'élève revient au choix de départ. */
export async function declineRequest(userId: string) {
  await requireAdmin();
  const [u] = await query<{ email: string; first_name: string }>("SELECT email, first_name FROM users WHERE id = ?", [userId]);
  await execute("UPDATE users SET engagement = 'none', sponsor_request = NULL WHERE id = ?", [userId]);
  if (u) {
    await notify(
      u.email,
      "Votre demande de parrainage",
      `Bonjour ${u.first_name},\n\nNous n'avons pas pu donner suite à votre demande de parrainage pour le moment. N'hésitez pas à nous écrire pour en parler :\n${siteUrl()}/contact\n\nL'équipe e-team`,
    );
  }
  revalidatePath("/admin/parrainage");
}

/** Crée ou modifie une cagnotte. */
export async function saveFund(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const title = String(formData.get("title") ?? "").trim().slice(0, 160);
  const description = String(formData.get("description") ?? "").trim().slice(0, 2000);
  const goal = Math.max(0, Math.round(Number(formData.get("goal")) || 0));
  const raised = Math.max(0, Math.round(Number(formData.get("raised")) || 0));
  const active = formData.get("active") === "on" ? 1 : 0;
  if (title.length < 3) return { error: "Indiquez le titre de la cagnotte.", field: "title" };
  if (id) {
    await execute("UPDATE funds SET title = ?, description = ?, goal_eur = ?, raised_eur = ?, active = ? WHERE id = ?", [title, description, goal, raised, active, id]);
  } else {
    await execute("INSERT INTO funds (id, title, description, goal_eur, raised_eur, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, 99)", [
      randomUUID(),
      title,
      description,
      goal,
      raised,
      active,
    ]);
  }
  revalidatePath("/admin/parrainage");
  revalidatePath("/don");
  return { ok: "Cagnotte enregistrée." };
}
