"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/server/auth";
import { acceptSos, askSos, dropSos, joinSos } from "@/lib/server/sos";
import type { FormState } from "./auth";

// SOS = cours immédiat (règles : src/lib/server/sos.ts, partagées avec l'application mobile).

export async function launchSos(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/sos");
  const r = await askSos(user, Number(formData.get("duration")), String(formData.get("subject") ?? ""));
  if ("code" in r) return { error: r.error };
  return {
    ok: r.teachers
      ? `Demande envoyée à ${r.teachers} enseignant${r.teachers > 1 ? "s" : ""}. Restez sur cette page : le cours s'ouvre dès qu'un enseignant accepte.`
      : "Votre demande est enregistrée, mais aucun enseignant n'est disponible pour le moment.",
  };
}

export async function cancelSos(requestId: string) {
  await dropSos(await requireUser("/sos"), requestId);
}

/** L'enseignant accepte : le premier qui clique obtient la demande, le cours est créé et démarre maintenant. */
export async function takeSos(requestId: string) {
  const r = await acceptSos(await requireUser("/espace-enseignant"), requestId);
  if ("code" in r) redirect(r.code === "taken" ? "/espace-enseignant?sos=deja-pris#sos" : "/espace-enseignant");
  redirect(`/cours/${r.lessonId}?salle=1`);
}

/** L'enseignant choisit de participer (ou non) aux cours immédiats. */
export async function setSosOptIn(on: boolean) {
  await joinSos(await requireUser("/espace-enseignant"), on);
  revalidatePath("/espace-enseignant");
}
