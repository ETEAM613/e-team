import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/auth";
import { nowMs } from "@/lib/server/clock";
import { lessonsWhere } from "@/lib/server/lessons";
import LessonList from "../LessonList";
import { PageTitle, Panel, Tabs } from "../ui";

export const metadata: Metadata = { title: "Cours" };

const END = "l.starts_at + INTERVAL l.duration_min MINUTE";
const VIEWS = [
  { id: "avenir", label: "À venir", where: `l.status = 'booked' AND ${END} > UTC_TIMESTAMP()`, order: "l.starts_at", empty: "Aucun cours à venir.", text: "" },
  { id: "confirmer", label: "À confirmer", where: `l.status = 'booked' AND ${END} <= UTC_TIMESTAMP() AND l.starts_at > UTC_TIMESTAMP() - INTERVAL 30 DAY AND l.teacher_outcome IS NULL AND l.student_outcome IS NULL`, order: "l.starts_at DESC", empty: "Aucun cours à confirmer.", text: "Ni l'enseignant ni l'élève n'ont dit si le cours a eu lieu. Vous pouvez le dire à leur place : cela compte pour le paiement de l'enseignant." },
  { id: "passes", label: "Passés", where: `l.status = 'booked' AND ${END} <= UTC_TIMESTAMP()`, order: "l.starts_at DESC", empty: "Aucun cours passé.", text: "" },
  { id: "annules", label: "Annulés", where: "l.status = 'cancelled'", order: "l.starts_at DESC", empty: "Aucun cours annulé.", text: "" },
];

export default async function LessonsPage({ searchParams }: { searchParams: Promise<{ vue?: string }> }) {
  await requireAdmin();
  const vue = (await searchParams).vue;
  const v = VIEWS.find((x) => x.id === vue) ?? VIEWS[0];
  const lessons = await lessonsWhere(v.where, [], v.order, 200);
  return (
    <>
      <PageTitle title="Cours" text="Pour réserver un cours à quelqu'un, ouvrez sa fiche dans « Personnes »." />
      <Tabs current={v.id} tabs={VIEWS.map((x) => ({ id: x.id, label: x.label, href: `/admin/cours?vue=${x.id}` }))} />
      <Panel>
        {v.text && <p className="mb-2 text-sm text-muted">{v.text}</p>}
        <LessonList lessons={lessons} now={nowMs()} empty={v.empty} />
      </Panel>
    </>
  );
}
