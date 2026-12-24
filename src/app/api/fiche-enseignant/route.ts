import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/server/auth";
import { saveTeacher, teacherForm } from "@/lib/server/teacher-profile";

/** Enregistrement automatique de la fiche enseignant, pendant que la personne la remplit sur le site. */
export async function POST(request: Request) {
  // Le cookie de session ne sert que depuis nos propres pages
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return Response.json({ error: "Refusé." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Vous n'êtes plus connecté. Reconnectez-vous." }, { status: 401 });
  const form = await request.formData().catch(() => null);
  // Une demande illisible ne doit pas vider la fiche
  if (!form || !form.has("name")) return Response.json({ error: "Réessayez dans un instant." }, { status: 400 });
  form.set("intent", "auto");
  const r = await saveTeacher(user, teacherForm(form));
  if ("code" in r) return Response.json({ error: r.error }, { status: 400 });
  if (r.state === "updated") revalidatePath("/enseignants", "layout");
  return Response.json(r);
}
