import type { Metadata } from "next";
import Link from "next/link";
import { Clock, HeartHandshake, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { engagementOf, monthBounds, studiedMinutes } from "@/lib/server/engagement";
import { eur, formatHours, HOUR_EUR, sponsorAmount, tierOf } from "@/lib/engagement";
import { nowMs } from "@/lib/server/clock";
import { btn } from "@/components/ui";
import EngagementChoice from "./EngagementChoice";

export const metadata: Metadata = { title: "Mon engagement" };

export default async function EngagementPage() {
  const user = await requireUser("/mon-engagement");
  if (user.role !== "eleve") {
    return (
      <div className="container-page max-w-2xl py-16 text-center">
        <h1 className="text-3xl font-extrabold">Mon engagement</h1>
        <p className="mt-3 text-muted">Cette page concerne les élèves.</p>
      </div>
    );
  }

  const info = await engagementOf(user);
  const tier = tierOf(info.tier);
  const { start, end } = monthBounds(new Date(nowMs()));
  const minutes = info.engagement === "sponsor" ? await studiedMinutes(user.id, start, end) : 0;

  return (
    <div className="container-page max-w-4xl py-12">
      <div className="mesh-dark overflow-hidden rounded-[2.5rem] p-8 text-white sm:p-12">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-300">e-team · association</p>
        <h1 className="mt-3 text-4xl font-extrabold leading-tight sm:text-5xl">L&apos;étude de la Torah, offerte de l&apos;un à l&apos;autre</h1>
        <p className="mt-4 max-w-2xl text-lg text-white/80">
          Chaque cours sur e-team est financé par de généreux donateurs, qui offrent des milliers d&apos;heures d&apos;étude. Votre premier cours vous a
          été offert. À votre tour de faire étudier quelqu&apos;un : vous étudiez, et vous faites étudier. <strong className="text-white">Vous gagnez double.</strong>
        </p>
      </div>

      {/* Situation actuelle */}
      {info.engagement === "sponsor" && tier && (
        <section className="mt-8 rounded-[2rem] border border-line bg-white p-7">
          <div className="flex flex-wrap items-center gap-4">
            <span className={`grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br text-white ${tier.tone}`}>
              <Sparkles className="h-7 w-7" />
            </span>
            <div className="flex-1">
              <p className="text-sm font-bold text-muted">Vous êtes parrain</p>
              <p className="text-2xl font-extrabold">Niveau {tier.name} · ×{tier.level}</p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl bg-surface p-4">
              <p className="text-xs font-bold uppercase text-muted">Étudié ce mois-ci</p>
              <p className="mt-1 text-xl font-extrabold">{formatHours(minutes)}</p>
            </div>
            <div className="rounded-2xl bg-surface p-4">
              <p className="text-xs font-bold uppercase text-muted">Vous offrez</p>
              <p className="mt-1 text-xl font-extrabold">{formatHours(minutes * tier.level)}</p>
            </div>
            <div className="rounded-2xl bg-brand-50 p-4">
              <p className="text-xs font-bold uppercase text-brand-700">Votre don du mois</p>
              <p className="mt-1 text-xl font-extrabold text-brand-700">{eur(sponsorAmount(minutes, tier.level))}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted">
            Base : {eur(HOUR_EUR)} par heure d&apos;étude ({eur(HOUR_EUR / 2)} la demi-heure). Les cours de vos enfants comptent aussi. Un reçu fiscal vous sera envoyé
            pour chaque don.
          </p>
        </section>
      )}

      {info.engagement === "waiting" && (
        <p className="mt-8 flex gap-3 rounded-[1.5rem] bg-amber-50 p-5 font-semibold text-amber-800">
          <Clock className="mt-0.5 h-5 w-5 shrink-0" /> Votre demande de parrainage est en cours d&apos;étude. L&apos;équipe vous contacte rapidement.
        </p>
      )}

      {info.engagement === "sponsored" && (
        <section className="mt-8 rounded-[2rem] border border-line bg-white p-7">
          <p className="flex items-center gap-2 text-2xl font-extrabold">
            <HeartHandshake className="h-7 w-7 text-pink-500" /> Vous êtes parrainé(e)
          </p>
          <p className="mt-2 text-muted">
            Heures offertes : <strong className="text-ink">{formatHours(info.grantedMin)}</strong> · utilisées : <strong className="text-ink">{formatHours(info.usedMin)}</strong> ·
            restantes : <strong className="text-ink">{formatHours(Math.max(0, info.grantedMin - info.usedMin))}</strong>
          </p>
          <Link href="/enseignants" className={`${btn.primary} mt-5`}>Réserver un cours</Link>
        </section>
      )}

      {/* Choix (ou changement de niveau) */}
      {info.engagement !== "sponsored" && (
        <section className="mt-8">
          <h2 className="text-2xl font-extrabold">{info.engagement === "sponsor" ? "Changer de niveau" : "Choisissez votre engagement"}</h2>
          {info.engagement === "none" && !info.firstDone && (
            <p className="mt-2 text-sm text-muted">Rien ne presse : vous pourrez choisir après votre premier cours.</p>
          )}
          <EngagementChoice current={info.engagement} currentTier={info.tier} />
        </section>
      )}
    </div>
  );
}
