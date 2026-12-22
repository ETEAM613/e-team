"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/server/auth";
import { book, cancel } from "@/lib/server/booking";
import { finish, start } from "@/lib/server/classroom";
import { execute } from "@/lib/server/db";
import { getTeacherRowByUser } from "@/lib/server/teachers";
import { isTimezone } from "@/lib/time";
import type { FormState } from "./auth";

/* ---------- Disponibilités de l'enseignant ---------- */

export async function saveAvailability(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/espace-enseignant");
  const row = await getTeacherRowByUser(user.id);
  if (!row) return { error: "Complétez d'abord votre profil enseignant." };

  const tz = String(formData.get("timezone") ?? "Europe/Paris");
  if (!isTimezone(tz)) return { error: "Fuseau horaire invalide." };

  const cells = new Set(
    formData
      .getAll("slot")
      .map(String)
      .filter((v) => /^[0-6]-(1?\d|2[0-3])$/.test(v)),
  );

  await execute("UPDATE teacher_profiles SET timezone = ? WHERE id = ?", [tz, row.id]);
  await execute("DELETE FROM teacher_availability WHERE teacher_profile_id = ?", [row.id]);
  for (const c of cells) {
    const [w, h] = c.split("-").map(Number);
    await execute("INSERT INTO teacher_availability (teacher_profile_id, weekday, hour) VALUES (?, ?, ?)", [row.id, w, h]);
  }
  revalidatePath("/espace-enseignant");
  return { ok: `Disponibilités enregistrées : ${cells.size} heure${cells.size > 1 ? "s" : ""} par semaine.` };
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

/**
 * Enregistre les jours modifiés : { "2026-12-07": [18, 19] } remplace la semaine type ce jour-là,
 * [] bloque la journée, null revient à la semaine type.
 */
export async function saveDayOverrides(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/espace-enseignant");
  const row = await getTeacherRowByUser(user.id);
  if (!row) return { error: "Complétez d'abord votre profil enseignant." };

  let changes: Record<string, number[] | null> = {};
  try {
    changes = JSON.parse(String(formData.get("days") ?? "{}"));
  } catch {
    return { error: "Modifications illisibles, rechargez la page." };
  }

  const today = new Date();
  const min = new Date(today.getTime() - 2 * 86400000).toISOString().slice(0, 10);
  const max = new Date(today.getTime() + 45 * 86400000).toISOString().slice(0, 10);
  let count = 0;
  for (const [day, hours] of Object.entries(changes)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < min || day > max) continue;
    if (hours === null) {
      await execute("DELETE FROM availability_days WHERE teacher_profile_id = ? AND day = ?", [row.id, day]);
    } else {
      const clean = [...new Set(hours.map(Number).filter((h) => Number.isInteger(h) && h >= 0 && h <= 23))].sort((a, b) => a - b);
      await execute(
        "INSERT INTO availability_days (teacher_profile_id, day, hours) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE hours = VALUES(hours)",
        [row.id, day, JSON.stringify(clean)],
      );
    }
    count++;
  }
  revalidatePath("/espace-enseignant");
  return { ok: count ? `Calendrier enregistré (${count} jour${count > 1 ? "s" : ""} modifié${count > 1 ? "s" : ""}).` : "Aucun changement." };
}
