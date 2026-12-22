import { json, options, withUser } from "@/lib/server/app-api";
import { listTeachers } from "@/lib/server/teachers";
import { subjectLabels } from "@/lib/subjects";
import { byAvailability, filterTeachers, matchesText } from "@/lib/teacher-filters";

export const OPTIONS = options;

const EXCERPT = 140;

/** Recherche d'enseignants. Le tri hommes / femmes est fait par listTeachers. */
export const GET = withUser(async (user, request) => {
  const q = new URL(request.url).searchParams;
  const text = (k: string) => (q.get(k) ?? "").slice(0, 200);
  const list = (k: string) => text(k).split(",").filter(Boolean);
  // Sous-choix d'une matière : « type:iyoun,traite:berakhot »
  const sel = Object.fromEntries(list("detail").map((p) => p.split(":")).filter((p) => p.length === 2));
  const subject = text("matiere") ? { subject: text("matiere"), sel } : null;
  const teachers = filterTeachers(await listTeachers(user.gender), {
    subject,
    level: text("niveau"),
    language: text("langue"),
    days: list("jours"),
    moments: list("moments"),
    sos: text("sos") === "1",
  })
    .filter((t) => matchesText(t, text("q")))
    .sort(byAvailability);
  return json({
    teachers: teachers.map((t) => ({
      slug: t.id,
      name: t.name,
      hasPhoto: !!t.photo,
      verified: t.verified,
      sos: t.availableNow,
      subjects: subjectLabels(t.subjects),
      languages: t.languages,
      excerpt: t.bio.length > EXCERPT ? `${t.bio.slice(0, EXCERPT).replace(/[\s,;:.]+\S*$/, "")}…` : t.bio,
    })),
  });
});
