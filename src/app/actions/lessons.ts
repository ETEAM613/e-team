"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/server/auth";
import { book, cancel } from "@/lib/server/booking";
import { execute, query } from "@/lib/server/db";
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

type LessonCtx = {
  student_id: string;
  teacher_user: string | null;
  starts_at: Date;
  duration_min: number;
  status: string;
  call_modes: string;
  teacher_phone: string | null;
  started_at: Date | null;
};

async function lessonCtx(lessonId: string, userId: string) {
  const [l] = await query<LessonCtx>(
    `SELECT l.student_id, t.user_id AS teacher_user, l.starts_at, l.duration_min, l.status, t.call_modes, t.phone AS teacher_phone, l.started_at
       FROM lessons l JOIN teacher_profiles t ON t.id = l.teacher_profile_id WHERE l.id = ?`,
    [lessonId],
  );
  if (!l || (l.student_id !== userId && l.teacher_user !== userId)) return null;
  return l;
}

export type StartState = { error?: string; href?: string } | undefined;

/** Démarre le cours avec le moyen choisi ; renvoie l'adresse à ouvrir (salle vidéo, WhatsApp ou téléphone). */
export async function startLesson(_: StartState, formData: FormData): Promise<StartState> {
  const lessonId = String(formData.get("lesson") ?? "");
  const mode = String(formData.get("mode") ?? "") as "video" | "whatsapp" | "phone";
  const user = await requireUser(`/cours/${lessonId}`);
  const l = await lessonCtx(lessonId, user.id);
  if (!l || l.status !== "booked") return { error: "Cours introuvable." };

  const start = new Date(l.starts_at).getTime();
  const end = start + l.duration_min * 60000;
  if (Date.now() < start - 10 * 60000) return { error: "Le cours ouvre 10 minutes avant l'heure prévue." };
  if (Date.now() > end + 30 * 60000) return { error: "L'heure de ce cours est passée." };

  let modes: string[] = ["video"];
  try {
    modes = JSON.parse(l.call_modes);
  } catch {}
  if (!modes.includes(mode)) return { error: "Ce moyen n'est pas proposé par l'enseignant." };
  if (mode === "video" && !process.env.DAILY_API_KEY) return { error: "La vidéo e-team n'est pas encore activée." };
  if (mode !== "video" && !l.teacher_phone) return { error: "Numéro de l'enseignant indisponible." };

  await execute("UPDATE lessons SET mode = ?, started_at = COALESCE(started_at, UTC_TIMESTAMP()) WHERE id = ?", [mode, lessonId]);
  revalidatePath(`/cours/${lessonId}`);

  const digits = (l.teacher_phone ?? "").replace(/\D/g, "");
  if (mode === "whatsapp") return { href: `https://wa.me/${digits}` };
  if (mode === "phone") return { href: `tel:+${digits}` };
  return { href: `/cours/${lessonId}?salle=1` };
}

const reportSchemaOutcomes = ["done", "early", "student_absent", "teacher_absent"] as const;

/** Fin du cours : chacun indique ce qui s'est passé (base de la comptabilité et du paiement des enseignants). */
export async function reportLesson(_: FormState, formData: FormData): Promise<FormState> {
  const lessonId = String(formData.get("lesson") ?? "");
  const user = await requireUser(`/cours/${lessonId}`);
  const l = await lessonCtx(lessonId, user.id);
  if (!l || l.status !== "booked") return { error: "Cours introuvable." };
  if (Date.now() < new Date(l.starts_at).getTime()) return { error: "Le cours n'a pas encore commencé." };

  const outcome = String(formData.get("outcome") ?? "") as (typeof reportSchemaOutcomes)[number];
  if (!reportSchemaOutcomes.includes(outcome)) return { error: "Indiquez comment s'est passé le cours." };
  let minutes: number | null = null;
  if (outcome === "done" || outcome === "early") {
    minutes = Math.round(Number(formData.get("minutes")));
    if (!minutes || minutes < 1 || minutes > l.duration_min + 60) return { error: "Indiquez la durée réelle du cours, en minutes." };
  }

  const who = l.teacher_user === user.id ? "teacher" : "student";
  await execute(`UPDATE lessons SET ${who}_outcome = ?, ${who}_minutes = ? WHERE id = ?`, [outcome, minutes, lessonId]);
  revalidatePath(`/cours/${lessonId}`);
  revalidatePath("/mon-compte");
  revalidatePath("/espace-enseignant");
  revalidatePath("/admin");
  return { ok: "Merci, c'est enregistré." };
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
