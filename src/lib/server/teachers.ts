import "server-only";
import { query } from "./db";
import { migrate } from "./migrate";
import { getCurrentUser } from "./auth";
import { TEACHERS, type Audience, type CallMode, type Gender, type Moment, type Teacher } from "@/lib/data";
import { bandOf, weekdayOfKey } from "@/lib/time";

// Sans base configurée (ex. copie de secours), on affiche les profils de démonstration.
const hasDb = () => !!process.env.DATABASE_URL;

// Accès aux profils enseignants. Le tri hommes/femmes est fait ICI, côté serveur :
// un compte ne reçoit jamais les profils qu'il ne doit pas voir.

export type TeacherStatus = "draft" | "pending" | "approved" | "rejected";

export type TeacherRow = {
  id: string;
  user_id: string | null;
  slug: string;
  display_name: string;
  title: string;
  gender: Gender;
  accepts: string;
  subjects: string;
  languages: string;
  levels: string;
  available: string;
  experience: string;
  headline: string;
  bio: string;
  country: string;
  status: TeacherStatus;
  admin_note: string | null;
  available_now: number;
  rating: string | number;
  reviews: number;
  lessons: number;
  students: number;
  gradient: string;
  is_demo: number;
  timezone: string;
  call_modes: string;
  phone: string | null;
  photo: string | null;
  is_test: number;
};

const list = <T,>(json: string): T[] => {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export function toTeacher(r: TeacherRow): Teacher {
  return {
    id: r.slug,
    name: r.display_name,
    title: r.title,
    gender: r.gender,
    accepts: list<Audience>(r.accepts),
    subjects: list<string>(r.subjects),
    languages: list<string>(r.languages),
    levels: list<string>(r.levels),
    available: list<Moment>(r.available),
    experience: list<string>(r.experience),
    headline: r.headline,
    bio: r.bio,
    // Le lieu de vie de l'enseignant n'est jamais envoyé au public (seule l'administration le voit).
    country: "",
    availableNow: !!r.available_now,
    rating: Number(r.rating),
    reviews: r.reviews,
    lessons: r.lessons,
    students: r.students,
    gradient: r.gradient,
    verified: r.status === "approved",
    callModes: r.call_modes ? list<CallMode>(r.call_modes) : ["video"],
    photo: r.photo ?? null,
  };
}

/** Les comptes de démonstration ne voient que l'enseignant de démonstration, et inversement. */
const testFlag = async () => ((await getCurrentUser())?.isTest ? 1 : 0);

const teachesKids = (t: Teacher) => t.accepts.includes("garcon") || t.accepts.includes("fille");

/**
 * Enseignants validés visibles : ceux du même genre pour un compte.
 * Le site de base (visiteur non connecté) est celui des hommes : uniquement des enseignants hommes.
 * Les enseignantes ne se voient que dans l'espace Femmes (et l'espace Enfants).
 */
export async function listTeachers(viewerGender: Gender | null): Promise<Teacher[]> {
  const g: Gender = viewerGender ?? "homme";
  if (!hasDb()) return TEACHERS.filter((t) => t.gender === g);
  await migrate();
  const rows = await query<TeacherRow>("SELECT * FROM teacher_profiles WHERE status = 'approved' AND gender = ? AND is_test = ?", [g, await testFlag()]);
  return withOpenSlots(rows);
}

/**
 * Ajoute à chaque enseignant ses jours/moments ouverts (semaine type + jours ajoutés dans le calendrier
 * des 5 prochaines semaines), pour les filtres « Jour » et « Horaires ».
 * Les profils de démonstration n'ont pas de calendrier : ils restent visibles pour tous les jours.
 */
async function withOpenSlots(rows: TeacherRow[]): Promise<Teacher[]> {
  const real = rows.filter((r) => !r.is_demo).map((r) => r.id);
  const open = new Map<string, Set<string>>();
  if (real.length) {
    const marks = real.map(() => "?").join(",");
    const tpl = await query<{ teacher_profile_id: string; weekday: number; hour: number }>(
      `SELECT teacher_profile_id, weekday, hour FROM teacher_availability WHERE teacher_profile_id IN (${marks})`,
      real,
    );
    const days = await query<{ teacher_profile_id: string; day: string; hours: string }>(
      `SELECT teacher_profile_id, DATE_FORMAT(day, '%Y-%m-%d') AS day, hours FROM availability_days
        WHERE teacher_profile_id IN (${marks}) AND day BETWEEN UTC_DATE() AND UTC_DATE() + INTERVAL 35 DAY`,
      real,
    );
    const add = (id: string, weekday: number, hour: number) => {
      if (!open.has(id)) open.set(id, new Set());
      open.get(id)!.add(`${weekday}-${bandOf(hour).key}`);
    };
    for (const t of tpl) add(t.teacher_profile_id, t.weekday, t.hour);
    for (const d of days) {
      let hours: number[] = [];
      try {
        hours = JSON.parse(d.hours);
      } catch {}
      for (const h of hours) add(d.teacher_profile_id, weekdayOfKey(d.day), h);
    }
  }
  return rows.map((r) => ({ ...toTeacher(r), openSlots: r.is_demo ? undefined : [...(open.get(r.id) ?? [])] }));
}

/** Enseignants pour enfants (validés). */
export async function listKidsTeachers(): Promise<Teacher[]> {
  if (!hasDb()) return TEACHERS.filter(teachesKids);
  await migrate();
  const rows = await query<TeacherRow>("SELECT * FROM teacher_profiles WHERE status = 'approved' AND is_test = ?", [await testFlag()]);
  return (await withOpenSlots(rows)).filter(teachesKids);
}

/**
 * Fiche d'un enseignant pour un visiteur donné. Renvoie null si elle n'existe pas,
 * n'est pas validée, ou ne correspond pas au compte (sauf enseignant pour enfants).
 */
export async function getTeacherForViewer(slug: string, viewerGender: Gender | null): Promise<Teacher | null> {
  let t: Teacher | undefined;
  if (!hasDb()) t = TEACHERS.find((x) => x.id === slug);
  else {
    await migrate();
    const rows = await query<TeacherRow>("SELECT * FROM teacher_profiles WHERE slug = ? AND status = 'approved' AND is_test = ?", [slug, await testFlag()]);
    t = rows[0] ? toTeacher(rows[0]) : undefined;
  }
  if (!t) return null;
  if (viewerGender && t.gender !== viewerGender && !teachesKids(t)) return null;
  return t;
}

export async function getTeacherRowByUser(userId: string): Promise<TeacherRow | null> {
  await migrate();
  const rows = await query<TeacherRow>("SELECT * FROM teacher_profiles WHERE user_id = ?", [userId]);
  return rows[0] ?? null;
}
