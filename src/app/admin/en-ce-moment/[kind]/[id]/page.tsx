import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireAdmin } from "@/lib/server/auth";
import { watchRoom } from "@/lib/server/watch";
import { Empty } from "../../../ui";

export const metadata: Metadata = { title: "Regarder un cours" };

export default async function WatchPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const admin = await requireAdmin();
  const { kind, id } = await params;
  let room: Awaited<ReturnType<typeof watchRoom>> = null;
  try {
    room = await watchRoom(admin, kind, id);
  } catch (err) {
    console.error("[e-team] regarder un cours :", err);
  }
  return (
    <>
      <Link href="/admin/en-ce-moment" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ChevronLeft className="h-4 w-4" /> Cours en ce moment</Link>
      {room ? (
        <>
          <h1 className="mt-3 text-2xl font-extrabold">{room.title}</h1>
          <p className="mt-1 text-muted">Vous voyez et vous entendez. Vous n&apos;apparaissez pas dans le cours, et personne ne peut vous voir ni vous entendre.</p>
          <div className="mt-4 overflow-hidden rounded-3xl bg-ink">
            {/* Daily refuse de s'ouvrir (« Browser not supported ») sans l'accès caméra et micro ; le jeton, lui, interdit tout envoi */}
            <iframe src={`${room.url}?t=${room.token}`} allow="camera; microphone; fullscreen; autoplay" className="h-[72vh] min-h-[480px] w-full" title="Cours en direct" />
          </div>
        </>
      ) : (
        <div className="mt-4"><Empty>Ce cours n&apos;est pas ouvert en vidéo en ce moment.</Empty></div>
      )}
    </>
  );
}
