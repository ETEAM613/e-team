"use server";

import { requireUser } from "@/lib/server/auth";
import { review } from "@/lib/server/classroom";
import type { FormState } from "./auth";

/** Avis de l'élève après un cours : visible UNIQUEMENT par les administrateurs (ni l'enseignant, ni le public). */
export async function sendFeedback(_: FormState, formData: FormData): Promise<FormState> {
  const text = (k: string) => String(formData.get(k) ?? "");
  const user = await requireUser(`/cours/${text("lesson")}`);
  const r = await review(user, text("lesson"), { stars: Number(text("stars")), comment: text("comment"), platform: text("platform") });
  if ("code" in r) return r.code === "stars" ? { error: r.error, field: "stars" } : { error: r.error };
  return { ok: "Merci pour votre avis ! Il a été transmis à l'équipe e-team." };
}
