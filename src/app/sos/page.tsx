import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, Video, Zap } from "lucide-react";
import PageHero from "@/components/PageHero";
import Avatar from "@/components/Avatar";
import AutoRefresh from "@/components/AutoRefresh";
import { btn } from "@/components/ui";
import { getCurrentUser } from "@/lib/server/auth";
import { listTeachers } from "@/lib/server/teachers";
import { myCurrentSos, SOS_EXPIRE_MINUTES } from "@/lib/server/sos";
import { nowMs } from "@/lib/server/clock";
import { cancelSos } from "@/app/actions/sos";
import LaunchSosForm from "./LaunchSosForm";

export const metadata: Metadata = { title: "Un cours de Torah tout de suite (SOS)", description: "Pas besoin de chercher une date ni une heure : choisissez 30 minutes ou 1 heure, et le premier enseignant disponible commence le cours avec vous tout de suite, en vidéo sur e-team." };

export default async function SosPage() {
  const user = await getCurrentUser();
  const teachers = (await listTeachers(user?.gender ?? null)).filter((t) => t.availableNow);
  const current = user && process.env.DATABASE_URL ? await myCurrentSos(user.id) : null;
  const justTaken = current?.status === "taken" && current.lessonId && nowMs() - current.createdAt.getTime() < 25 * 60000;

  return (
    <>
      <PageHero
        eyebrow="SOS · cours immédiat"
        title="Un cours maintenant, sans rendez-vous."
        text="Pas besoin de chercher une date ni une heure : choisissez 30 minutes ou 1 heure, et le premier enseignant disponible commence le cours avec vous tout de suite, en vidéo sur e-team."
        gradient="from-rose-500 via-red-500 to-orange-500"
        icon={<Zap className="h-7 w-7 fill-white" />}
      />

      <div className="container-page grid gap-8 py-10 lg:grid-cols-[1.2fr_1fr]">
        <div>
          {!user ? (
            <div className="rounded-[2rem] border border-line bg-white p-7 text-center">
              <h2 className="text-2xl font-extrabold">Connectez-vous pour demander un cours immédiat</h2>
              <p className="mt-2 text-muted">Le cours se déroule en vidéo sur e-team, dès qu&apos;un enseignant accepte.</p>
              <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                <Link href="/connexion?suite=/sos" className={btn.dark}>Connexion</Link>
                <Link href="/inscription" className={btn.primary}>Créer mon compte</Link>
              </div>
            </div>
          ) : current?.status === "open" ? (
            <div className="rounded-[2rem] border-2 border-rose-200 bg-white p-7">
              <AutoRefresh seconds={6} />
              <p className="flex items-center gap-2 text-lg font-extrabold text-rose-600">
                <Clock className="h-5 w-5 animate-pulse" /> Recherche d&apos;un enseignant disponible…
              </p>
              <p className="mt-3 rounded-2xl bg-surface p-4">
                Cours de {current.durationMin === 30 ? "30 minutes" : "1 heure"}
                {current.question ? ` · ${current.question}` : ""}
              </p>
              <p className="mt-3 text-sm text-muted">
                Restez sur cette page : le cours s&apos;ouvre automatiquement dès qu&apos;un enseignant accepte (vous recevez aussi un e-mail). La demande reste
                ouverte {SOS_EXPIRE_MINUTES} minutes.
              </p>
              <form action={cancelSos.bind(null, current.id)} className="mt-5">
                <button className={btn.outline}>Annuler ma demande</button>
              </form>
            </div>
          ) : current?.status === "taken" && current.lessonId ? (
            <div className="rounded-[2rem] border-2 border-emerald-200 bg-white p-7">
              {justTaken && <AutoRefresh goTo={`/cours/${current.lessonId}?salle=1`} />}
              <p className="flex items-center gap-2 text-lg font-extrabold text-emerald-600">
                <CheckCircle2 className="h-5 w-5" /> {current.teacherName} a accepté : votre cours commence !
              </p>
              <Link href={`/cours/${current.lessonId}?salle=1`} className={`${btn.primary} mt-5`}>
                <Video className="h-5 w-5" /> Rejoindre le cours
              </Link>
              <div className="mt-6 border-t border-line pt-6">
                <p className="mb-3 font-bold">Un autre cours immédiat ?</p>
                <LaunchSosForm />
              </div>
            </div>
          ) : (
            <div className="rounded-[2rem] border border-line bg-white p-7">
              <h2 className="text-2xl font-extrabold">Je veux un cours maintenant</h2>
              <p className="mt-1 text-sm text-muted">Le premier enseignant disponible accepte et le cours démarre aussitôt.</p>
              <div className="mt-5">
                <LaunchSosForm />
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-[2rem] border border-line bg-white p-6">
            <p className="font-extrabold">
              {teachers.length} enseignant{teachers.length > 1 ? "s" : ""} prêt{teachers.length > 1 ? "s" : ""} à faire cours sans rendez-vous
            </p>
            <p className="text-sm text-muted">Ils sont prévenus à chaque demande.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {teachers.slice(0, 12).map((t) => (
                <Link
                  key={t.id}
                  href={`/enseignants/${t.id}`}
                  className="inline-flex items-center gap-2.5 rounded-full border border-line bg-surface/60 py-1.5 pl-1.5 pr-4 text-sm font-bold text-ink transition hover:border-brand-300 hover:bg-brand-50"
                >
                  <Avatar name={t.name} gradient={t.gradient} size={36} photo={t.photo} />
                  <span>{t.name}</span>
                </Link>
              ))}
            </div>
          </div>
          <div className="rounded-[2rem] bg-ink p-6 text-white">
            {[
              "Vous choisissez 30 minutes ou 1 heure.",
              "Les enseignants disponibles reçoivent votre demande.",
              "Le premier qui accepte lance le cours : vous êtes ensemble en vidéo, tout de suite.",
            ].map((step, i) => (
              <p key={step} className="flex gap-3 py-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-rose-500 text-sm font-extrabold">{i + 1}</span>
                <span className="text-white/85">{step}</span>
              </p>
            ))}
          </div>
        </aside>
      </div>
    </>
  );
}
