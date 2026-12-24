import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { migrate } from "@/lib/server/migrate";
import { Empty, PageTitle, Panel, shortDay } from "../ui";

export const metadata: Metadata = { title: "Avis des élèves" };

export default async function ReviewsPage() {
  await requireAdmin();
  await migrate();
  const [averages, rows] = await Promise.all([
    query<{ name: string; user_id: string | null; avg: string; n: number }>("SELECT t.display_name AS name, t.user_id, AVG(f.stars) AS avg, COUNT(*) AS n FROM lesson_feedback f JOIN teacher_profiles t ON t.id = f.teacher_profile_id GROUP BY t.id, t.display_name, t.user_id ORDER BY avg DESC"),
    query<{ lesson_id: string; student_id: string; stars: number; comment: string; platform: string; created_at: Date; teacher: string; student: string }>(
      `SELECT f.lesson_id, f.student_id, f.stars, f.comment, f.platform, f.created_at, t.display_name AS teacher, CONCAT(u.first_name, ' ', u.last_name) AS student
         FROM lesson_feedback f JOIN teacher_profiles t ON t.id = f.teacher_profile_id JOIN users u ON u.id = f.student_id ORDER BY f.created_at DESC LIMIT 100`,
    ),
  ]);
  return (
    <>
      <PageTitle title="Avis des élèves" text="Seulement pour l'équipe : ni les enseignants ni le public ne les voient." />
      {averages.length > 0 && (
        <Panel title="Note moyenne">
          <ul className="grid gap-2 sm:grid-cols-2">
            {averages.map((a) => <li key={a.name} className="flex justify-between gap-3 rounded-2xl bg-surface p-4"><span className="font-bold">{a.user_id ? <Link href={`/admin/personnes/${a.user_id}`} className="hover:underline">{a.name}</Link> : a.name}</span><span>{Number(a.avg).toFixed(1).replace(".", ",")}/5 · {a.n} avis</span></li>)}
          </ul>
        </Panel>
      )}
      <Panel title="Derniers avis">
        {rows.length === 0 && <Empty>Aucun avis pour le moment.</Empty>}
        <ul className="divide-y divide-line">
          {rows.map((f) => (
            <li key={f.lesson_id} className="py-4">
              <p><b>{f.stars}/5</b> · <Link href={`/admin/personnes/${f.student_id}`} className="font-bold text-brand-700 hover:underline">{f.student}</Link> sur <b>{f.teacher}</b> <span className="text-sm text-muted">· {shortDay(f.created_at)} · <Link href={`/cours/${f.lesson_id}`} className="hover:underline">voir le cours</Link></span></p>
              {f.comment && <p className="mt-1 whitespace-pre-line">{f.comment}</p>}
              {f.platform && <p className="mt-1 whitespace-pre-line text-sm text-brand-700">Sur le site : {f.platform}</p>}
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
