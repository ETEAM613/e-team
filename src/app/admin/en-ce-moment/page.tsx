import type { Metadata } from "next";
import Link from "next/link";
import { Eye } from "lucide-react";
import LocalTime from "@/components/LocalTime";
import { requireAdmin } from "@/lib/server/auth";
import { dailyEnabled } from "@/lib/server/daily";
import { lessonsNow } from "@/lib/server/watch";
import { Badge, Empty, PageTitle, Panel, smallBtn } from "../ui";
import Refresh from "../Refresh";

export const metadata: Metadata = { title: "Cours en ce moment" };

export default async function NowPage() {
  await requireAdmin();
  const list = await lessonsNow();
  return (
    <>
      <Refresh />
      <PageTitle title="Cours en ce moment" text="Tous les cours qui se passent maintenant, ceux des enfants d'abord. Appuyez sur « Regarder » pour voir et écouter : vous n'apparaissez pas dans le cours et personne ne vous entend." />
      {!dailyEnabled() && <p className="mt-6 rounded-2xl bg-amber-50 p-4 font-semibold text-amber-900">La vidéo n&apos;est pas activée sur ce site.</p>}
      <Panel>
        {list.length === 0 && <Empty>Aucun cours en ce moment. La page se met à jour toute seule.</Empty>}
        <ul className="divide-y divide-line">
          {list.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
              <div className="min-w-56 flex-1">
                <p className="font-bold">{l.kind === "cours" ? "Élève : " : ""}{l.title}</p>
                <p className="font-bold">Enseignant : {l.people}</p>
                <p className="text-sm text-muted"> <LocalTime iso={l.startsAt.toISOString()} mode="time" /> · {l.durationMin} min</p>
                {l.present.length > 0 && <p className="mt-1 text-sm font-semibold text-emerald-800">Dans la salle : {l.present.join(", ")}</p>}
              </div>
              {l.child && <Badge tone="amber">Enfant</Badge>}
              {l.kind === "direct" && <Badge tone="blue">Cours en direct</Badge>}
              {l.mode === "whatsapp" || l.mode === "phone" ? (
                <span className="text-sm font-semibold text-muted">Par {l.mode === "whatsapp" ? "WhatsApp" : "téléphone"} : impossible à regarder</span>
              ) : l.canWatch ? (
                <Link href={`/admin/en-ce-moment/${l.kind}/${l.id}`} prefetch={false} className={`${smallBtn} bg-ink text-white`}><Eye className="h-4 w-4" /> Regarder</Link>
              ) : (
                <span className="text-sm font-semibold text-muted">Pas encore commencé</span>
              )}
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
