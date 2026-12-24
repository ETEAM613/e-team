import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { saveTeacherDays, saveTeacherFor, saveTeacherWeek } from "@/app/actions/admin";
import AvailabilityEditor from "@/app/espace-enseignant/AvailabilityEditor";
import CalendarEditor from "@/app/espace-enseignant/CalendarEditor";
import TeacherProfileForm from "@/app/espace-enseignant/TeacherProfileForm";
import { getPerson } from "@/lib/server/admin";
import { calendarOf } from "@/lib/server/agenda";
import { requireAdmin } from "@/lib/server/auth";
import { teacherLessons } from "@/lib/server/lessons";
import { getTeacherRowByUser, toTeacher } from "@/lib/server/teachers";
import { addDaysKey, normalizeTz, weekdayOfKey } from "@/lib/time";
import { PageTitle, Panel } from "../../../ui";

export const metadata: Metadata = { title: "Modifier un enseignant" };

/** L'équipe modifie tout le profil et les horaires d'un enseignant, avec les mêmes écrans que lui. */
export default async function EditTeacherPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const p = /^[0-9a-f-]{36}$/i.test(id) ? await getPerson(id) : null;
  if (!p || p.role !== "enseignant") notFound();
  const row = await getTeacherRowByUser(p.id);
  const t = row ? toTeacher(row) : null;
  const calendar = row ? await calendarOf(row, await teacherLessons(p.id)) : null;
  const sunday = calendar ? addDaysKey(calendar.today, -weekdayOfKey(calendar.today)) : "";
  const weeks = calendar ? Array.from({ length: 5 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDaysKey(sunday, w * 7 + d))) : [];
  return (
    <>
      <Link href={`/admin/personnes/${p.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ChevronLeft className="h-4 w-4" /> Sa fiche</Link>
      <div className="mt-3"><PageTitle title={`Modifier ${t?.name ?? `${p.first_name} ${p.last_name}`}`} text="Ce sont les mêmes écrans que dans son espace. Vos changements sont visibles tout de suite, chez lui et sur le site." /></div>
      <TeacherProfileForm
        save={saveTeacherFor.bind(null, p.id)}
        gender={p.gender}
        status={row?.status ?? "draft"}
        initial={{
          name: (t?.name ?? `${p.first_name} ${p.last_name}`).replace(/^Rav\s+/i, ""),
          photo: row?.photo ?? "",
          bio: t?.bio ?? "",
          timezone: row?.timezone ?? normalizeTz(p.timezone),
          subjects: t?.subjects ?? [],
          languages: t?.languages ?? ["Français"],
          levels: t?.levels ?? [],
          kids: (t?.accepts ?? []).some((a) => a === "garcon" || a === "fille"),
          callModes: t?.callModes ?? ["video"],
          phone: row?.phone ?? "",
        }}
      />
      {row && calendar && (
        <Panel id="horaires" title="Ses horaires" text="Chaque clic s'enregistre tout seul.">
          <h3 className="font-extrabold">Semaine type</h3>
          <div className="mt-3"><AvailabilityEditor initial={calendar.week} timezone={row.timezone} save={saveTeacherWeek.bind(null, p.id)} /></div>
          <h3 className="mt-8 font-extrabold">Les 5 prochaines semaines</h3>
          <div className="mt-3"><CalendarEditor weeks={weeks} today={calendar.today} template={calendar.week} overrides={calendar.overrides} booked={calendar.booked} holy={calendar.holy} save={saveTeacherDays.bind(null, p.id)} /></div>
        </Panel>
      )}
    </>
  );
}
