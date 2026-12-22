import { json, options, withUser } from "@/lib/server/app-api";
import { getTeacherForViewer } from "@/lib/server/teachers";

export const OPTIONS = options;

/** Photo d'un enseignant, demandée à part pour que les listes restent légères. Mêmes règles d'accès que la fiche. */
export const GET = withUser<{ slug: string }>(async (user, _request, { slug }) => json({ photo: (await getTeacherForViewer(slug, user.gender))?.photo ?? null }));
