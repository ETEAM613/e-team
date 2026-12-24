import { json, options, withVisitor } from "@/lib/server/app-api";
import { teacherCard } from "@/lib/server/app-cards";
import { listTeachers } from "@/lib/server/teachers";
import { byAvailability, filterTeachers, matchesText } from "@/lib/teacher-filters";

export const OPTIONS = options;

/** Recherche d'enseignants. Le tri hommes / femmes est fait par listTeachers. */
export const GET = withVisitor(async (user, request) => {
  const q = new URL(request.url).searchParams;
  const text = (k: string) => (q.get(k) ?? "").slice(0, 200);
  const list = (k: string) => text(k).split(",").filter(Boolean);
  // Sous-choix d'une matière : « type:iyoun,traite:berakhot »
  const sel = Object.fromEntries(list("detail").map((p) => p.split(":")).filter((p) => p.length === 2));
  const subject = text("matiere") ? { subject: text("matiere"), sel } : null;
  const teachers = filterTeachers(await listTeachers(user?.gender ?? null), {
    subject,
    level: text("niveau"),
    language: text("langue"),
    days: list("jours"),
    moments: list("moments"),
    sos: text("sos") === "1",
  })
    .filter((t) => matchesText(t, text("q")))
    .sort(byAvailability);
  return json({ teachers: teachers.map(teacherCard) });
});
