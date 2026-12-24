import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, CheckCircle2, ChevronLeft, Clock, Radio, Users, Video } from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth";
import { getLive, LIVE_OPEN_BEFORE_MIN } from "@/lib/server/live";
import { enterLive, liveFor } from "@/lib/server/live-room";
import { dailyEnabled } from "@/lib/server/daily";
import { registerLive, unregisterLive } from "@/app/actions/live";
import Avatar from "@/components/Avatar";
import LocalTime from "@/components/LocalTime";
import Unavailable from "@/components/Unavailable";
import VideoTerms from "@/components/VideoTerms";
import { VIDEO_NOTICE } from "@/lib/video-terms";
import { btn } from "@/components/ui";

export const metadata: Metadata = { title: "Cours en direct" };

export default async function LivePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ salle?: string; inscrit?: string }>;
}) {
  const { id } = await params;
  const { salle, inscrit } = await searchParams;
  const user = await getCurrentUser();
  const live = await getLive(id, user?.id ?? null);

  if (!live || !liveFor(live, user).visible)
    return (
      <div className="container-page py-12">
        <Unavailable />
      </div>
    );

  const { isTeacher, canJoin, open, finished } = liveFor(live, user);
  const entry = salle && user ? await enterLive(user, live) : null;
  const room = entry === "terms" ? null : entry;

  return (
    <div className={`container-page py-10 ${room ? "max-w-6xl" : "max-w-3xl"}`}>
      <Link href="/cours-en-direct" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Tous les cours en direct
      </Link>

      {inscrit && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 font-bold text-emerald-700">
          <CheckCircle2 className="h-5 w-5" /> Vous êtes inscrit(e) ! Le lien vous a aussi été envoyé par e-mail.
        </p>
      )}

      {entry === "terms" && <VideoTerms path={`/direct/${live.id}`} />}
      {room && (
        <div className="mt-6 overflow-hidden rounded-[2rem] border border-line bg-ink">
          <iframe
            src={`${room.url}?t=${room.token}`}
            allow="camera; microphone; fullscreen; display-capture; autoplay"
            className="h-[72vh] min-h-[480px] w-full"
            title="Cours en direct e-team"
          />
          <p className="px-4 py-2.5 text-center text-sm text-white/80">{VIDEO_NOTICE}</p>
        </div>
      )}

      <div className="mt-6 space-y-5 rounded-[2rem] border border-line bg-white p-7">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700">
          <Radio className="h-3.5 w-3.5" /> Cours en direct · gratuit
        </span>
        {live.status !== "approved" && (
          <p className="rounded-2xl bg-amber-50 p-3 text-sm font-bold text-amber-800">
            {live.status === "pending" ? "En attente de validation par l'équipe." : live.status === "rejected" ? "Proposition non retenue." : "Cours annulé."}
          </p>
        )}
        <h1 className="text-3xl font-extrabold sm:text-4xl">{live.title}</h1>
        <div className="flex items-center gap-3">
          <Avatar name={live.teacherName} gradient={live.teacherGradient} size={52} photo={live.teacherPhoto} />
          <Link href={`/enseignants/${live.teacherSlug}`} className="font-bold hover:underline">{live.teacherName}</Link>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-muted">
          <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-teal-600" /> <LocalTime iso={live.startsAt.toISOString()} /></span>
          <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-teal-600" /> {live.durationMin} min</span>
          <span className="flex items-center gap-1.5"><Users className="h-4 w-4 text-teal-600" /> {live.registered} inscrit{live.registered > 1 ? "s" : ""}</span>
        </div>
        <p className="whitespace-pre-line leading-relaxed text-ink/85">{live.description}</p>

        {live.status === "approved" && !finished && (
          <div className="border-t border-line pt-5">
            {!user ? (
              <div className="flex flex-wrap gap-3">
                <Link href={`/connexion?suite=/direct/${live.id}`} className={btn.dark}>Connexion</Link>
                <Link href="/inscription" className={btn.primary}>Créer mon compte pour m&apos;inscrire</Link>
              </div>
            ) : canJoin ? (
              open ? (
                entry ? null : dailyEnabled() ? (
                  <Link href={`/direct/${live.id}?salle=1`} className={`${btn.primary} !py-4 text-lg`}>
                    <Video className="h-5 w-5" /> {isTeacher ? "Lancer mon cours en direct" : "Rejoindre le cours"}
                  </Link>
                ) : (
                  <p className="font-bold text-muted">La vidéo n&apos;est pas encore configurée sur ce site.</p>
                )
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="flex-1 font-bold text-emerald-700">
                    {isTeacher ? "C'est votre cours." : "✓ Vous êtes inscrit(e)."} La salle ouvre {LIVE_OPEN_BEFORE_MIN} minutes avant le début.
                  </p>
                  {live.iAmRegistered && !isTeacher && (
                    <form action={unregisterLive.bind(null, live.id)}>
                      <button className="rounded-full px-4 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50">Me désinscrire</button>
                    </form>
                  )}
                </div>
              )
            ) : (
              <form action={registerLive.bind(null, live.id)}>
                <button className={`${btn.primary} !py-4 text-lg`}>{open ? "M'inscrire et rejoindre" : "M'inscrire gratuitement"}</button>
              </form>
            )}
          </div>
        )}
        {finished && <p className="border-t border-line pt-5 font-bold text-muted">Ce cours est terminé.</p>}
      </div>
    </div>
  );
}
