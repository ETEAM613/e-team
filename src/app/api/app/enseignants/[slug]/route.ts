import { json, options, withVisitor } from "@/lib/server/app-api";
import { blockText } from "@/lib/server/app-texts";
import { query } from "@/lib/server/db";
import { engagementOf } from "@/lib/server/engagement";
import { freeSlots } from "@/lib/server/lessons";
import { getTeacherRowBySlug } from "@/lib/server/messages";
import { getTeacherForViewer } from "@/lib/server/teachers";
import { describe, subjectLabels } from "@/lib/subjects";

export const OPTIONS = options;

/** Fiche d'un enseignant, avec ses créneaux libres et pour qui on peut réserver. */
export const GET = withVisitor<{ slug: string }>(async (user, _request, { slug }) => {
  const t = await getTeacherForViewer(slug, user?.gender ?? null);
  const row = t && (await getTeacherRowBySlug(slug));
  if (!t || !row) return json({ error: "Cette fiche n'est pas disponible." }, 404);

  // Un profil sans compte est une démonstration ; on ne réserve pas non plus avec soi-même
  const bookable = !!row.user_id && row.user_id !== user?.id;
  const profile = { id: row.id, timezone: row.timezone };
  const [slots30, slots60, children, eng] = await Promise.all([
    bookable ? freeSlots(profile, 30, user?.id ?? null, user?.timezone) : [],
    bookable ? freeSlots(profile, 60, user?.id ?? null, user?.timezone) : [],
    !user ? [] : query<{ id: string; first_name: string; gender: "garcon" | "fille" }>("SELECT id, first_name, gender FROM children WHERE parent_id = ? ORDER BY first_name", [user.id]),
    user ? engagementOf(user) : null,
  ]);
  const self = !!user && t.gender === user.gender && t.accepts.includes(user.gender);
  return json({
    teacher: {
      slug: t.id,
      name: t.name,
      hasPhoto: !!t.photo,
      verified: t.verified,
      sos: t.availableNow,
      bio: t.bio,
      languages: t.languages,
      levels: t.levels,
      callModes: t.callModes ?? ["video"],
      subjects: describe(t.subjects),
      subjectLabels: subjectLabels(t.subjects),
    },
    bookable,
    slots: { 30: slots30, 60: slots60 },
    // « Moi » a un identifiant vide
    who: [...(self ? [{ id: "", name: "Moi" }] : []), ...children.filter((c) => t.accepts.includes(c.gender)).map((c) => ({ id: c.id, name: c.first_name }))],
    block: eng?.block ? blockText(eng.block) : null,
  });
});
