import type { Metadata } from "next";
import Link from "next/link";
import { setContactHandled } from "@/app/actions/contact";
import LocalTime from "@/components/LocalTime";
import { requireAdmin } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { migrate } from "@/lib/server/migrate";
import { Empty, PageTitle, smallBtn } from "../ui";

export const metadata: Metadata = { title: "Messages reçus" };

export default async function ContactAdminPage() {
  await requireAdmin();
  await migrate();
  const rows = await query<{ id: string; name: string; email: string; phone: string | null; subject: string; message: string; handled: number; created_at: Date; user_id: string | null }>(
    `SELECT m.*, (SELECT u.id FROM users u WHERE u.email = m.email AND u.deleted_at IS NULL LIMIT 1) AS user_id FROM contact_messages m ORDER BY m.handled, m.created_at DESC LIMIT 100`,
  );
  return (
    <>
      <PageTitle title="Page Contact" text="Messages envoyés depuis la page Contact du site. Chacun arrive aussi par e-mail." />
      <div className="mt-6 space-y-4">
        {rows.length === 0 && <Empty>Aucun message pour le moment.</Empty>}
        {rows.map((c) => (
          <article key={c.id} className={`rounded-3xl border border-line p-5 sm:p-6 ${c.handled ? "bg-surface" : "bg-white"}`}>
            <h2 className="text-lg font-extrabold">{c.subject}</h2>
            <p className="break-words text-sm text-muted">{c.name} · {c.email}{c.phone ? ` · ${c.phone}` : ""} · <LocalTime iso={new Date(c.created_at).toISOString()} /></p>
            <p className="mt-3 whitespace-pre-line">{c.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {c.user_id && <Link href={`/admin/messagerie/${c.user_id}`} className={`${smallBtn} bg-ink text-white`}>Répondre dans sa messagerie</Link>}
              <a href={`mailto:${c.email}?subject=${encodeURIComponent(`Re : ${c.subject}`)}`} className={`${smallBtn} ${c.user_id ? "border border-line bg-white hover:border-ink" : "bg-ink text-white"}`}>Répondre par e-mail</a>
              {c.user_id && <Link href={`/admin/personnes/${c.user_id}`} className={`${smallBtn} border border-line bg-white hover:border-ink`}>Voir sa fiche</Link>}
              <form action={setContactHandled.bind(null, c.id, !c.handled)}><button className={`${smallBtn} border border-line bg-white hover:border-ink`}>{c.handled ? "À traiter de nouveau" : "C'est traité"}</button></form>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
