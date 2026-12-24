import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, MessageCircle } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { openBinomeChat } from "@/lib/server/binome";
import { markRead } from "@/lib/server/chat";
import { query } from "@/lib/server/db";
import {
  canMessageTeacher,
  getConversationForUser,
  getTeacherRowBySlug,
  getThread,
  listConversations,
  type ThreadMessage,
} from "@/lib/server/messages";
import Avatar from "@/components/Avatar";
import Ticks from "@/components/Ticks";
import { btn } from "@/components/ui";
import Composer from "./Composer";
import ChatMenu from "./ChatMenu";
import { blockState } from "@/lib/server/safety";
import AutoRefresh from "./AutoRefresh";
import ChatScreen from "./ChatScreen";

export const metadata: Metadata = { title: "Messagerie" };

const timeFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });

type Selected =
  | { kind: "thread"; id: string; name: string; gradient: string; slug: string; team: boolean; messages: ThreadMessage[]; block: "me" | "them" | null }
  | { kind: "new"; name: string; gradient: string; slug: string; binome?: string }
  | { kind: "blocked"; reason: string }
  | null;

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ c?: string; to?: string; binome?: string }> }) {
  const { c, to, binome } = await searchParams;
  const user = await requireUser(to ? `/messages?to=${encodeURIComponent(to)}` : binome ? "/binome" : "/messages");

  let selected: Selected = null;

  if (to) {
    const row = await getTeacherRowBySlug(to);
    if (!row) selected = { kind: "blocked", reason: "Enseignant introuvable." };
    else {
      const existing = await query<{ id: string }>("SELECT id FROM conversations WHERE student_id = ? AND teacher_profile_id = ?", [user.id, row.id]);
      if (existing[0]) redirect(`/messages?c=${existing[0].id}`);
      if (!row.user_id) selected = { kind: "blocked", reason: "Ce profil est une démonstration : il ne reçoit pas de messages. Les vrais enseignants arrivent bientôt !" };
      else if (!(await canMessageTeacher(user, row))) selected = { kind: "blocked", reason: "Vous ne pouvez pas écrire à cet enseignant." };
      else selected = { kind: "new", name: row.display_name, gradient: row.gradient, slug: row.slug };
    }
  } else if (binome) {
    const chat = await openBinomeChat(user, binome);
    if ("code" in chat) selected = { kind: "blocked", reason: chat.error };
    else if (chat.conversationId) redirect(`/messages?c=${chat.conversationId}`);
    else selected = { kind: "new", name: chat.name, gradient: "from-emerald-400 to-teal-600", slug: "", binome };
  } else if (c) {
    const conv = await getConversationForUser(user, c);
    if (!conv) selected = { kind: "blocked", reason: "Conversation introuvable." };
    else {
      // Les messages reçus deviennent « lus » à l'ouverture
      await markRead(user, c);
      const list = await listConversations(user);
      const summary = list.find((x) => x.id === c);
      selected = {
        kind: "thread",
        id: c,
        name: summary?.otherName ?? "",
        gradient: summary?.gradient ?? "from-slate-400 to-slate-600",
        slug: summary?.teacherSlug ?? "",
        team: !!summary?.team,
        messages: await getThread(user, c),
        block: await blockState(user.id, conv.student_id === user.id ? conv.teacher_user : conv.student_id),
      };
    }
  }

  const conversations = await listConversations(user);
  const hasSelection = selected !== null;

  return (
    <div className="container-page py-6 lg:py-8">
      <AutoRefresh />
      <h1 className="text-3xl font-extrabold sm:text-4xl">Messagerie</h1>
      {/* Le bouton WhatsApp flottant cacherait le bouton « Envoyer » */}
      <style>{"[data-whatsapp-button]{display:none}"}</style>

      {/* Sur ordinateur : un cadre de hauteur fixe, la liste et la conversation défilent chacune à l'intérieur */}
      <div className="mt-6 grid min-h-[420px] overflow-hidden rounded-[2rem] border border-line bg-white lg:h-[calc(100dvh-13rem)] lg:grid-cols-[340px_1fr]">
        {/* Liste des conversations */}
        <aside className={`min-h-0 overflow-y-auto border-line lg:border-r ${hasSelection ? "hidden lg:block" : ""}`}>
          {conversations.length === 0 ? (
            <div className="p-8 text-center">
              <MessageCircle className="mx-auto h-10 w-10 text-brand-300" />
              <p className="mt-3 font-bold">Aucune conversation</p>
              <p className="mt-1 text-sm text-muted">
                {user.role === "enseignant"
                  ? "Les messages de vos élèves apparaîtront ici."
                  : "Écrivez à un enseignant depuis sa fiche."}
              </p>
              {user.role !== "enseignant" && (
                <Link href="/enseignants" className={`${btn.primary} mt-5 !py-2.5 text-sm`}>Trouver un enseignant</Link>
              )}
            </div>
          ) : (
            <ul>
              {conversations.map((cv) => {
                const active = selected?.kind === "thread" && selected.id === cv.id;
                return (
                  <li key={cv.id}>
                    <Link
                      href={`/messages?c=${cv.id}`}
                      className={`flex items-center gap-3 border-b border-line px-4 py-3.5 transition ${active ? "bg-brand-50" : "hover:bg-surface"}`}
                    >
                      <Avatar name={cv.otherName} gradient={cv.gradient} size={44} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate font-bold">{cv.otherName}</span>
                          <span className="shrink-0 text-[11px] text-muted">{timeFmt.format(cv.lastAt)}</span>
                        </span>
                        <span className="flex items-center justify-between gap-2">
                          <span className={`flex min-w-0 items-center gap-1 text-sm ${cv.unread ? "font-bold text-ink" : "text-muted"}`}>
                            {cv.lastState && <Ticks state={cv.lastState} />}
                            <span className="truncate">{cv.lastBody ?? "…"}</span>
                          </span>
                          {cv.unread > 0 && (
                            <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-brand-500 px-1.5 text-[11px] font-bold text-white">
                              {cv.unread}
                            </span>
                          )}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Conversation */}
        {(!selected || selected.kind === "blocked") && (
        <section className={`flex flex-col ${hasSelection ? "" : "hidden lg:flex"}`}>
          {!selected && (
            <div className="grid flex-1 place-items-center p-10 text-center text-muted">
              <div>
                <MessageCircle className="mx-auto h-12 w-12 text-brand-200" />
                <p className="mt-3">Choisissez une conversation.</p>
              </div>
            </div>
          )}

          {selected?.kind === "blocked" && (
            <div className="grid flex-1 place-items-center p-10 text-center">
              <div>
                <p className="font-bold">{selected.reason}</p>
                <Link href="/enseignants" className={`${btn.outline} mt-5`}>Voir les enseignants</Link>
              </div>
            </div>
          )}

        </section>
        )}

          {(selected?.kind === "thread" || selected?.kind === "new") && (
            <ChatScreen>
              <header className="flex shrink-0 items-center gap-3 border-b border-line bg-white px-3 py-2.5 lg:px-4 lg:py-3">
                <Link href="/messages" className="rounded-full p-2 hover:bg-surface lg:hidden" aria-label="Retour aux conversations">
                  <ChevronLeft className="h-6 w-6" />
                </Link>
                <Avatar name={selected.name} gradient={selected.gradient} size={40} />
                <p className="min-w-0 flex-1 truncate font-extrabold">{selected.name}</p>
                {selected.slug && user.role !== "enseignant" && (
                  <Link href={`/enseignants/${selected.slug}`} className="text-sm font-bold text-brand-600 hover:underline">Voir la fiche</Link>
                )}
                {selected.kind === "thread" && !selected.team && <ChatMenu key={selected.id} conversationId={selected.id} name={selected.name} blocked={selected.block === "me"} />}
              </header>

              {/* Seule cette zone défile ; elle s'ouvre sur les derniers messages */}
              <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain bg-surface/50 px-3 py-4 lg:px-4">
                <div className="space-y-2">
                  {selected.kind === "new" && (
                    <p className="mx-auto max-w-sm rounded-2xl bg-white p-4 text-center text-sm text-muted ring-1 ring-line">
                      {selected.binome ? `Présentez-vous et proposez un moment : si ${selected.name} n'est pas en ligne, un e-mail lui est envoyé.` : "Présentez-vous et posez vos questions : si l'enseignant n'est pas en ligne, un e-mail le prévient."}
                    </p>
                  )}
                  {selected.kind === "thread" &&
                    selected.messages.map((m) => (
                      <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${
                            m.mine ? "rounded-br-md bg-brand-100 text-ink" : "rounded-bl-md bg-white ring-1 ring-line"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{m.body}</p>
                          <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted">
                            {timeFmt.format(m.createdAt)}
                            {m.mine && <Ticks state={m.state} />}
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {selected.kind === "thread" && selected.block ? (
                <p className="shrink-0 border-t border-line bg-white p-5 text-center text-sm font-semibold text-muted">
                  {selected.block === "me" ? "Vous avez bloqué cette personne. Pour lui réécrire, débloquez-la avec le menu en haut à droite." : "Vous ne pouvez plus écrire dans cette conversation."}
                </p>
              ) : (
              <Composer key={selected.kind === "thread" ? selected.id : selected.slug} conversationId={selected.kind === "thread" ? selected.id : ""} teacher={selected.kind === "new" ? selected.slug : ""} binome={selected.kind === "new" ? selected.binome : ""} />
              )}
            </ChatScreen>
          )}
      </div>
    </div>
  );
}
