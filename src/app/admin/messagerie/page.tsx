import type { Metadata } from "next";
import Link from "next/link";
import LocalTime from "@/components/LocalTime";
import { requireAdmin } from "@/lib/server/auth";
import { teamChats } from "@/lib/server/team-chat";
import Refresh from "../Refresh";
import { Empty, PageTitle, Panel, smallBtn } from "../ui";

export const metadata: Metadata = { title: "Messagerie de l'équipe" };

export default async function TeamInboxPage() {
  await requireAdmin();
  const chats = await teamChats();
  return (
    <>
      <Refresh />
      <PageTitle title="Messagerie de l'équipe" text="Vos échanges avec les élèves et les enseignants. Ils voient « L'équipe e-team » et peuvent vous répondre." />
      <Link href="/admin/personnes" className={`${smallBtn} mt-5 bg-ink text-white`}>Écrire à quelqu&apos;un</Link>
      <Panel>
        {chats.length === 0 && <Empty>Pas encore de message. Choisissez une personne, puis « Écrire ».</Empty>}
        <ul className="divide-y divide-line">
          {chats.map((c) => (
            <li key={c.userId}>
              <Link href={`/admin/messagerie/${c.userId}`} className="flex items-center gap-4 py-4 hover:underline">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{c.name}</span>
                  <span className={`block truncate text-sm ${c.unread ? "font-bold" : "text-muted"}`}>{c.fromTeam ? "Vous : " : ""}{c.last}</span>
                </span>
                <span className="shrink-0 text-right text-xs text-muted"><LocalTime iso={c.at.toISOString()} /></span>
                {c.unread > 0 && <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-full bg-sos-500 px-2 text-xs font-bold text-white">{c.unread}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
