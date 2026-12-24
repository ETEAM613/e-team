import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { btn } from "@/components/ui";

/** Ce qui rend e-team différent : la Torah reçue en direct, du maître à l'élève. */
export default function LivingTorah({ woman = false }: { woman?: boolean }) {
  return (
    <div className="mesh-dark relative overflow-hidden rounded-[2.5rem] px-7 py-14 text-white sm:px-16 sm:py-24">
      <p className="text-sm font-bold uppercase tracking-[0.14em] text-amber-300">La Torah vivante</p>
      <h2 className="mt-5 max-w-4xl text-4xl font-extrabold leading-[1.08] sm:text-6xl">
        La Torah n&apos;est pas un savoir que l&apos;on consulte. <span className="text-gradient">C&apos;est une parole que l&apos;on reçoit.</span>
      </h2>
      <div className="mt-10 grid gap-8 lg:mt-14 lg:grid-cols-[1fr_1.25fr] lg:gap-16">
        <p className="font-display text-2xl font-bold leading-snug sm:text-3xl">
          Un livre instruit.
          <br />
          Une vidéo explique.
          <br />
          <span className="text-amber-300">Seul un maître transmet.</span>
        </p>
        <div className="space-y-5 text-lg leading-relaxed text-white/85">
          <p>
            Entre le maître et l&apos;élève passe ce qu&apos;aucun enregistrement ne garde : un regard, un silence, une question qui en éveille
            une autre.
          </p>
          <p>C&apos;est dans cette rencontre que la Torah prend vie. Et c&apos;est là qu&apos;elle devient la vôtre.</p>
        </div>
      </div>
      <div className="mt-12 flex flex-col gap-6 border-t border-white/15 pt-8 lg:flex-row lg:items-center lg:justify-between">
        <blockquote className="max-w-xl text-white/75">
          « Moché reçut la Torah au Sinaï et la transmit à Yehochoua… » <cite className="whitespace-nowrap text-sm not-italic text-white/60">Pirkei Avot 1, 1</cite>
        </blockquote>
        <Link href="/enseignants" className={`${btn.light} shrink-0 self-start`}>
          {woman ? "Trouver mon enseignante" : "Trouver mon Rav"} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
