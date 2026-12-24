import type { Metadata } from "next";
import { requireAdmin } from "@/lib/server/auth";
import { figureNumbers, impactFigures } from "@/lib/server/figures";
import { PageTitle, Panel } from "../ui";
import FiguresForm from "./FiguresForm";

export const metadata: Metadata = { title: "Chiffres de l'accueil" };

export default async function FiguresPage() {
  await requireAdmin();
  const [n, shown] = await Promise.all([figureNumbers(), impactFigures()]);
  return (
    <>
      <PageTitle title="Chiffres de l'accueil" text="Le site compte tout seul les heures étudiées et les élèves en attente. Ajoutez ici ce qu'il ne peut pas voir : les cours donnés en dehors du site, les élèves qui attendent et que vous connaissez." />
      <Panel title="Ajouter"><FiguresForm counted={{ hours: n.hours, waiting: n.waiting }} extra={n.extra} /></Panel>
      <Panel title="Ce que les visiteurs voient">
        <div className="grid gap-3 sm:grid-cols-2">{shown.filter((f) => f.big).map((f) => <div key={f.l} className="rounded-2xl bg-surface p-5"><p className="font-display text-3xl font-extrabold">{f.v}</p><p className="text-muted">{f.l}</p></div>)}</div>
      </Panel>
    </>
  );
}
