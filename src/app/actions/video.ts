"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/server/auth";
import { videoTerms } from "@/lib/server/watch";
import { VIDEO_TERMS } from "@/lib/video-terms";
import type { FormState } from "./auth";

/** La personne coche la case avant sa première vidéo, puis entre dans le cours. */
export async function acceptVideoTerms(path: string, _: FormState, f: FormData): Promise<FormState> {
  const to = /^\/(cours|direct)\/[0-9a-f-]{36}$/i.test(path) ? path : "/mon-compte";
  const user = await requireUser(to);
  if (f.get("ok") !== "on") return { error: VIDEO_TERMS.vous.missing };
  await videoTerms(user.id, true);
  redirect(`${to}?salle=1`);
}
