import type { Metadata } from "next";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { adminCancelLive, setLiveStatus } from "@/app/actions/live";
import LocalTime from "@/components/LocalTime";
import { input } from "@/components/ui";
import { requireAdmin } from "@/lib/server/auth";
import { adminLives } from "@/lib/server/live";
import ConfirmButton from "../ConfirmButton";
import { Empty, PageTitle, Panel, smallBtn } from "../ui";

export const metadata: Metadata = { title: "Cours en direct" };
const who = (a: string) => (a === "homme" ? "Hommes" : "Femmes");

export default async function LivesAdminPage() {
  await requireAdmin();
  const { pending, upcoming } = await adminLives();
  return (
    <>
      <PageTitle title="Cours en direct" />
      <Panel title="Propositions à valider">
        {pending.length === 0 && <Empty>Aucune proposition en attente.</Empty>}
        <div className="divide-y divide-line">
          {pending.map((l) => (
            <article key={l.id} className="py-5 first:pt-0">
              <h3 className="text-lg font-extrabold">{l.title}</h3>
              <p className="text-sm text-muted">{l.teacherName} · {who(l.audience)} · <LocalTime iso={l.startsAt.toISOString()} /> · {l.durationMin} min</p>
              <p className="mt-2 whitespace-pre-line">{l.description}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <form action={setLiveStatus.bind(null, l.id, "approved")}><button className={`${smallBtn} bg-emerald-600 text-white hover:bg-emerald-700`}><Check className="h-4 w-4" /> Valider et publier</button></form>
                <form action={setLiveStatus.bind(null, l.id, "rejected")} className="flex flex-1 flex-wrap items-center gap-2">
                  <input name="note" aria-label="Motif du refus" placeholder="Motif (envoyé à l'enseignant)" className={`${input} !w-auto min-w-56 flex-1 !py-2 text-sm`} />
                  <button className={`${smallBtn} bg-rose-50 text-rose-700 hover:bg-rose-100`}><X className="h-4 w-4" /> Refuser</button>
                </form>
              </div>
            </article>
          ))}
        </div>
      </Panel>
      <Panel title="Programme publié">
        {upcoming.length === 0 && <Empty>Aucun cours en direct programmé.</Empty>}
        <ul className="divide-y divide-line">
          {upcoming.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
              <div className="min-w-56 flex-1">
                <Link href={`/direct/${l.id}`} className="font-bold hover:underline">{l.title}</Link>
                <p className="text-sm text-muted">{l.teacherName} · {who(l.audience)} · <LocalTime iso={l.startsAt.toISOString()} /> · {l.registered} inscrit{l.registered > 1 ? "s" : ""}</p>
              </div>
              <ConfirmButton action={adminCancelLive.bind(null, l.id)} sure="Annuler ? Les inscrits seront prévenus." className="min-h-9 text-sm font-bold text-rose-700 hover:underline">Annuler</ConfirmButton>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
