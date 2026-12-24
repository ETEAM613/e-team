import { body, json, options, str, strs, WITH_PHOTO, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { calendarOf } from "@/lib/server/agenda";
import { getTeacherRowByUser, toTeacher } from "@/lib/server/teachers";
import { MIN_BIO, saveTeacher } from "@/lib/server/teacher-profile";
import { CALL_MODES, LANGUAGES } from "@/lib/data";
import { CATALOG, teacherCatalogs } from "@/lib/subjects";
import { LEVELS } from "@/lib/teacher-filters";
import { normalizeTz, TIMEZONES } from "@/lib/time";

export const OPTIONS = options;

const TEACHERS_ONLY = "Cette page est réservée aux enseignants.";

/** Fiche de l'enseignant, son état (brouillon, en vérification, en ligne…) et les choix possibles. */
export const GET = withUser(async (user) => {
  if (user.role !== "enseignant") return json({ error: TEACHERS_ONLY }, 403);
  const row = await getTeacherRowByUser(user.id);
  const t = row ? toTeacher(row) : null;
  const hours = row ? (await calendarOf(row, [])).week.length > 0 : false;
  return json({
    status: row?.status ?? "draft",
    note: row?.status === "rejected" ? row.admin_note : null,
    slug: row?.slug ?? null,
    done: { profile: !!row?.photo && row.bio.trim().length >= MIN_BIO && !!t?.subjects.length, hours },
    gender: user.gender,
    minBio: MIN_BIO,
    profile: {
      name: (t?.name ?? `${user.firstName} ${user.lastName}`).replace(/^Rav\s+/i, ""),
      photo: row?.photo ?? "",
      bio: t?.bio ?? "",
      timezone: row?.timezone ?? normalizeTz(user.timezone),
      subjects: t?.subjects ?? [],
      languages: t?.languages ?? ["Français"],
      levels: t?.levels ?? [],
      kids: !!t?.accepts.some((a) => a === "garcon" || a === "fille"),
      callModes: t?.callModes ?? ["video"],
      phone: row?.phone ?? "",
    },
    choices: {
      catalogs: teacherCatalogs(user.gender, true).map((id) => ({ id, label: CATALOG[id].label, subjects: CATALOG[id].subjects })),
      countries: TIMEZONES,
      languages: LANGUAGES,
      levels: LEVELS,
      callModes: CALL_MODES.map((m) => ({ value: m.value, label: m.label })),
    },
  });
});

export const POST = withUser(async (user, request) => {
  if (user.role !== "enseignant") return json({ error: TEACHERS_ONLY }, 403);
  const b = await body(request, WITH_PHOTO);
  // Une demande illisible (photo trop lourde…) ne doit pas vider la fiche
  if (typeof b.name !== "string") return json({ error: "La fiche n'a pas pu être envoyée. Essaie avec une autre photo." }, 400);
  const r = await saveTeacher(user, {
    submit: b.submit === true,
    auto: b.auto === true,
    name: b.name,
    bio: str(b.bio),
    timezone: str(b.timezone),
    photo: str(b.photo),
    kids: b.kids === true,
    subjects: strs(b.subjects),
    languages: strs(b.languages),
    levels: strs(b.levels),
    callModes: strs(b.callModes),
    phone: str(b.phone),
  });
  if ("code" in r) return json({ error: `${failText(r)}${r.kept ? " Tout le reste est enregistré : tu peux finir plus tard." : ""}`, field: r.field, kept: !!r.kept }, 400);
  return json(r);
});
