"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveDays, saveWeek } from "@/lib/server/agenda";
import { requireUser } from "@/lib/server/auth";
import { book, cancel } from "@/lib/server/booking";
import { finish, start } from "@/lib/server/classroom";
import type { FormState } from "./auth";

/* ---------- Disponibilités de l'enseignant ---------- */

export async function saveAvailability(_: FormState, formData: FormData): Promise<FormState> {
  const r = await saveWeek(await requireUser("/espace-enseignant"), formData.getAll("slot").map(String));
  if ("code" in r) return { error: r.error };
  revalidatePath("/espace-enseignant");
  return { ok: `Disponibilités enregistrées : ${r.count} heure${r.count > 1 ? "s" : ""} par semaine.` };
}

/* ---------- Réservation ---------- */

export async function bookLesson(_: FormState, formData: FormData): Promise<FormState> {
  const text = (k: string) => String(formData.get(k) ?? "");
  const slug = text("teacher");
  const user = await requireUser(`/enseignants/${slug}#reserver`);
  const r = await book(user, { slug, start: text("start"), duration: Number(text("duration")), subject: text("subject"), childId: text("child"), tz: text("tz") });
  if (!("id" in r)) return { error: r.error };
  redirect(`/cours/${r.id}?reserve=1`);
}

/* ---------- Annulation ---------- */

export async function cancelLesson(lessonId: string) {
  const user = await requireUser("/mon-compte");
  redirect((await cancel(user, lessonId)) === "gone" ? "/mon-compte" : `/cours/${lessonId}`);
}

/* ---------- Déroulement du cours ---------- */

export type StartState = { error?: string; href?: string } | undefined;

/** Démarre le cours avec le moyen choisi ; renvoie l'adresse à ouvrir (salle vidéo, WhatsApp ou téléphone). */
export async function startLesson(_: StartState, formData: FormData): Promise<StartState> {
  const lessonId = String(formData.get("lesson") ?? "");
  const user = await requireUser(`/cours/${lessonId}`);
  const r = await start(user, lessonId, String(formData.get("mode") ?? ""));
  return "code" in r ? { error: r.error } : { href: r.href ?? `/cours/${lessonId}?salle=1` };
}

/** Fin du cours : chacun indique ce qui s'est passé (base de la comptabilité et du paiement des enseignants). */
export async function reportLesson(_: FormState, formData: FormData): Promise<FormState> {
  const lessonId = String(formData.get("lesson") ?? "");
  const user = await requireUser(`/cours/${lessonId}`);
  const r = await finish(user, lessonId, String(formData.get("outcome") ?? ""), Number(formData.get("minutes")));
  return "code" in r ? { error: r.error } : { ok: "Merci, c'est enregistré." };
}

/* ---------- Calendrier daté : modifications jour par jour ---------- */

export async function saveDayOverrides(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/espace-enseignant");
  let changes: unknown = null;
  try {
    changes = JSON.parse(String(formData.get("days") ?? "{}"));
  } catch {}
  const r = await saveDays(user, changes);
  if ("code" in r) return { error: r.error };
  revalidatePath("/espace-enseignant");
  return { ok: r.count ? `Calendrier enregistré (${r.count} jour${r.count > 1 ? "s" : ""} modifié${r.count > 1 ? "s" : ""}).` : "Aucun changement." };
}
