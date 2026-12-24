import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { removeDemoTeachers } from "@/app/actions/account";
import Avatar from "@/components/Avatar";
import { requireAdmin } from "@/lib/server/auth";
import { nowMs } from "@/lib/server/clock";
import { query } from "@/lib/server/db";
import { lessonState, lessonsWhere } from "@/lib/server/lessons";
import { toTeacher, type TeacherRow } from "@/lib/server/teachers";
import { describe } from "@/lib/subjects";
import ConfirmButton from "../ConfirmButton";
import TeacherReview from "../TeacherReview";
import { Badge, Empty, PageTitle, Panel, smallBtn } from "../ui";

export const metadata: Metadata = { title: "Enseignants" };

const PAY_EUR = 8; // par cours effectué
const monthFmt = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function TeachersAdminPage({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  await requireAdmin();
  const now = nowMs();
  const current = new Date(now).toISOString().slice(0, 7);
  const asked = (await searchParams).mois ?? "";
  const key = /^20\d{2}-(0[1-9]|1[0-2])$/.test(asked) && asked <= current ? asked : current;
  const [y, m] = key.split("-").map(Number);
  const from = new Date(Date.UTC(y, m - 1, 1));
  const to = new Date(Date.UTC(y, m, 1));
  const other = (d: number) => new Date(Date.UTC(y, m - 1 + d, 1)).toISOString().slice(0, 7);
  const [pending, rest, lessons] = await Promise.all([
    query<TeacherRow & { email: string | null }>("SELECT t.*, u.email FROM teacher_profiles t LEFT JOIN users u ON u.id = t.user_id WHERE t.status = 'pending' ORDER BY t.updated_at"),
    query<Pick<TeacherRow, "id" | "user_id" | "slug" | "display_name" | "gender" | "status" | "is_demo" | "is_test" | "available_now">>(
      "SELECT id, user_id, slug, display_name, gender, status, is_demo, is_test, available_now FROM teacher_profiles WHERE status <> 'pending' ORDER BY FIELD(status, 'approved', 'draft', 'rejected'), display_name",
    ),
    lessonsWhere("l.status = 'booked' AND l.starts_at >= ? AND l.starts_at < ? AND l.starts_at < UTC_TIMESTAMP()", [from, to], "l.starts_at", 5000),
  ]);
  const pay = new Map<string, { name: string; done: number; minutes: number; absent: number; confirm: number; clash: number }>();
  for (const l of lessons) {
    const st = lessonState(l, now);
    const r = pay.get(l.teacherSlug) ?? { name: l.teacherName, done: 0, minutes: 0, absent: 0, confirm: 0, clash: 0 };
    if (st.key === "done" || st.key === "early") {
      r.done++;
      r.minutes += st.minutes;
    } else if (st.key === "student_absent" || st.key === "teacher_absent") r.absent++;
    else if (st.key === "to_confirm") r.confirm++;
    if (l.teacherOutcome && l.studentOutcome && l.teacherOutcome !== l.studentOutcome) r.clash++;
    pay.set(l.teacherSlug, r);
  }
  const rows = [...pay.entries()].sort((a, b) => b[1].done - a[1].done);
  const total = rows.reduce((n, [, r]) => n + r.done, 0);
  const demo = rest.filter((t) => t.is_demo).length;
  return (
    <>
      <PageTitle title="Enseignants" />
      <Panel title="Profils à vérifier" text="Vérifiez les diplômes et les antécédents avant de valider.">
        {pending.length === 0 && <Empty>Aucun profil en attente.</Empty>}
        <div className="divide-y divide-line">
          {pending.map((row) => {
            const t = toTeacher(row);
            return (
              <article key={row.id} className="py-5 first:pt-0">
                <div className="flex flex-wrap items-start gap-4">
                  <Avatar name={t.name} gradient={t.gradient} size={80} photo={t.photo} />
                  <div className="min-w-56 flex-1">
                    <h3 className="text-lg font-extrabold">{row.user_id ? <Link href={`/admin/personnes/${row.user_id}`} className="hover:underline">{t.name}</Link> : t.name}</h3>
                    <p className="text-sm text-muted">{row.email} · {t.gender === "homme" ? "homme" : "femme"} · {row.country}{row.phone ? ` · ${row.phone}` : ""}{!t.photo ? " · sans photo" : ""}</p>
                    <p className="mt-2 whitespace-pre-line text-sm">{t.bio}</p>
                    <p className="mt-2 text-sm font-semibold">{describe(t.subjects).map((s) => (s.details ? `${s.label} (${s.details})` : s.label)).join(", ")}</p>
                  </div>
                </div>
                <div className="mt-4"><TeacherReview profileId={row.id} status={row.status} /></div>
              </article>
            );
          })}
        </div>
      </Panel>

      <Panel title="À payer aux enseignants" text={`${PAY_EUR} € par cours effectué. Un cours « à confirmer » n'est pas compté tant que personne n'a dit s'il a eu lieu.`}>
        <div className="flex items-center justify-between gap-3">
          <Link href={`/admin/enseignants?mois=${other(-1)}`} className={`${smallBtn} border border-line hover:border-ink`}><ChevronLeft className="h-4 w-4" /> Avant</Link>
          <p className="text-center font-extrabold first-letter:uppercase">{monthFmt.format(from)} · {total * PAY_EUR} €</p>
          {key < current ? <Link href={`/admin/enseignants?mois=${other(1)}`} className={`${smallBtn} border border-line hover:border-ink`}>Après <ChevronRight className="h-4 w-4" /></Link> : <span className="w-24" />}
        </div>
        <ul className="mt-3 divide-y divide-line">
          {rows.map(([slug, r]) => (
            <li key={slug} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-4">
              <div className="min-w-48 flex-1">
                <p className="font-bold">{r.name}</p>
                <p className="text-sm text-muted">{r.done} cours effectué{r.done > 1 ? "s" : ""} · {r.minutes} min{r.absent ? ` · ${r.absent} absence${r.absent > 1 ? "s" : ""}` : ""}</p>
              </div>
              {r.confirm > 0 && <Link href="/admin/cours?vue=confirmer"><Badge tone="amber">{r.confirm} à confirmer</Badge></Link>}
              {r.clash > 0 && <Badge tone="rose">{r.clash} désaccord{r.clash > 1 ? "s" : ""}</Badge>}
              <strong className="text-lg">{r.done * PAY_EUR} €</strong>
            </li>
          ))}
        </ul>
        {rows.length === 0 && <div className="mt-4"><Empty>Aucun cours ce mois-là.</Empty></div>}
      </Panel>

      <Panel title="Tous les enseignants">
        <ul className="divide-y divide-line">
          {rest.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
              {t.user_id ? <Link href={`/admin/personnes/${t.user_id}`} className="min-w-40 flex-1 font-bold hover:underline">{t.display_name}</Link> : <span className="min-w-40 flex-1 font-bold">{t.display_name}</span>}
              <span className="text-sm text-muted">{t.gender === "homme" ? "Homme" : "Femme"}</span>
              {!!t.available_now && t.status === "approved" && <Badge tone="green">Disponible SOS</Badge>}
              {!!t.is_test && <Badge tone="grey">Compte d&apos;essai</Badge>}
              {!!t.is_demo && <Badge tone="grey">Démonstration</Badge>}
              <Badge tone={t.status === "approved" ? "green" : t.status === "rejected" ? "rose" : "grey"}>{t.status === "approved" ? "En ligne" : t.status === "rejected" ? "Hors du site" : "Pas terminé"}</Badge>
            </li>
          ))}
        </ul>
        {demo > 0 && <div className="mt-4"><ConfirmButton action={removeDemoTeachers} sure="Supprimer pour toujours ?" className={`${smallBtn} bg-rose-50 text-rose-700`}>Supprimer les {demo} profils de démonstration</ConfirmButton></div>}
      </Panel>
    </>
  );
}
