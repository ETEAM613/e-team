import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { sendTeamMessage } from "@/app/actions/admin";
import Composer from "@/app/messages/Composer";
import LocalTime from "@/components/LocalTime";
import Ticks from "@/components/Ticks";
import { getPerson } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { teamThread } from "@/lib/server/team-chat";
import Refresh from "../../Refresh";
import { smallBtn } from "../../ui";

export const metadata: Metadata = { title: "Écrire" };

export default async function TeamChatPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const p = /^[0-9a-f-]{36}$/i.test(id) ? await getPerson(id) : null;
  if (!p) notFound();
  const messages = await teamThread(p.id);
  return (
    <>
      <Refresh seconds={6} />
      <Link href="/admin/messagerie" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ChevronLeft className="h-4 w-4" /> Messagerie de l&apos;équipe</Link>
      <section className="mt-3 flex h-[max(26rem,calc(100dvh-16rem))] flex-col overflow-hidden rounded-3xl border border-line bg-white">
        <header className="flex items-center gap-3 border-b border-line p-4">
          <h1 className="min-w-0 flex-1 truncate text-xl font-extrabold">{p.first_name} {p.last_name}</h1>
          <Link href={`/admin/personnes/${p.id}`} className={`${smallBtn} border border-line hover:border-ink`}>Sa fiche</Link>
        </header>
        <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto bg-surface/50 p-4">
          <div className="space-y-2">
            {messages.length === 0 && <p className="mx-auto max-w-sm rounded-2xl bg-white p-4 text-center text-sm text-muted ring-1 ring-line">Votre message arrivera dans sa messagerie, au nom de « L&apos;équipe e-team ». S&apos;il n&apos;est pas ouvert, un e-mail prévient {p.first_name}.</p>}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${m.mine ? "rounded-br-md bg-brand-100" : "rounded-bl-md bg-white ring-1 ring-line"}`}>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted"><LocalTime iso={m.createdAt.toISOString()} />{m.mine && <Ticks state={m.state} />}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        {p.role === "admin" ? <p className="border-t border-line p-4 text-center text-muted">Cette personne fait partie de l&apos;équipe.</p> : <Composer conversationId="" teacher="" send={sendTeamMessage.bind(null, p.id)} />}
      </section>
    </>
  );
}
