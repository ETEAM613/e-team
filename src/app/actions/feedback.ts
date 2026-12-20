"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/server/auth";
import { execute, query } from "@/lib/server/db";
import { migrate } from "@/lib/server/migrate";
import type { FormState } from "./auth";

/** Avis de l'élève après un cours : visible UNIQUEMENT par les administrateurs (ni l'enseignant, ni le public). */
export async function sendFeedback(_: FormState, formData: FormData): Promise<FormState> {
  const lessonId = String(formData.get("lesson") ?? "");
  const user = await requireUser(`/cours/${lessonId}`);
  await migrate();
  const [l] = await query<{ teacher_profile_id: string; starts_at: Date; status: string }>(
    "SELECT teacher_profile_id, starts_at, status FROM lessons WHERE id = ? AND student_id = ?",
    [lessonId, user.id],
  );
  if (!l || l.status !== "booked") return { error: "Cours introuvable." };
  if (Date.now() < new Date(l.starts_at).getTime()) return { error: "Vous pourrez donner votre avis après le cours." };

  const stars = Math.round(Number(formData.get("stars")));
  if (!(stars >= 1 && stars <= 5)) return { error: "Choisissez une note de 1 à 5 étoiles.", field: "stars" };
  const comment = String(formData.get("comment") ?? "").trim().slice(0, 2000);
  const platform = String(formData.get("platform") ?? "").trim().slice(0, 2000);

  await execute(
    `INSERT INTO lesson_feedback (lesson_id, student_id, teacher_profile_id, stars, comment, platform) VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE stars = VALUES(stars), comment = VALUES(comment), platform = VALUES(platform)`,
    [lessonId, user.id, l.teacher_profile_id, stars, comment, platform],
  );
  revalidatePath(`/cours/${lessonId}`);
  revalidatePath("/admin");
  return { ok: "Merci pour votre avis ! Il a été transmis à l'équipe e-team." };
}
