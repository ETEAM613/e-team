"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { requireAdmin, requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { notify, siteUrl } from "@/lib/server/mail";
import { cardSetupUrl } from "@/lib/server/payments";
import { askSponsorship, becomeSponsor } from "@/lib/server/sponsoring";
import { formatHours } from "@/lib/engagement";
import type { FormState } from "./auth";

/* ---------- Élève ---------- */

/** « Je parraine » : niveau ×1 à ×5, puis la carte la première fois. */
export async function chooseSponsor(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/mon-engagement");
  const opt = (k: string) => (formData.has(k) ? String(formData.get(k)) : null);
  const r = await becomeSponsor(user, { tier: Number(formData.get("tier")), cycle: opt("cycle"), currency: opt("currency") }, (u) => cardSetupUrl(u));
  if (!("code" in r) || r.code === "card_page") revalidatePath("/", "layout");
  if ("code" in r) return { error: r.error, field: r.field };
  if (r.card) redirect(r.card);
  if (r.changed) return { ok: `C'est noté : vous êtes maintenant parrain niveau ${r.tier}.${r.hasCard ? "" : " Pensez à enregistrer votre carte (bouton « Enregistrer ma carte » plus haut)."}` };
  return { ok: `Merci ! Vous êtes parrain niveau ${r.tier}. Vous pouvez de nouveau réserver vos cours.` };
}

/** « Je me fais parrainer » : demande examinée par l'équipe. */
export async function requestSponsorship(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/mon-engagement");
  const text = (k: string) => String(formData.get(k) ?? "");
  const r = await askSponsorship(user, { situation: text("situation"), message: text("message"), phone: text("phone") });
  if ("code" in r) return { error: r.error, field: r.field };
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
