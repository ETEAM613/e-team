import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, GraduationCap, Heart, PiggyBank, Users } from "lucide-react";
import PageHero from "@/components/PageHero";
import { transparencyFigures } from "@/lib/server/transparency";

export const metadata: Metadata = { title: "Transparence" };

const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export default async function TransparencyPage() {
  const T = await transparencyFigures();
  const max = Math.max(1, ...T.months.map((m) => Math.max(m.collected, m.distributed)));
  const balance = Math.max(0, T.collected - T.distributed);

  return (
    <>
      <PageHero
        eyebrow="Tableau de transparence · public"
        title="Où va chaque euro donné"
        text="La cagnotte de dons finance exclusivement l'étude des élèves parrainés. Les comptes sont publics, mis à jour chaque mois."
        gradient="from-ink via-brand-900 to-brand-700"
        icon={<BarChart3 className="h-7 w-7" />}
      />

      <div className="container-page py-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: PiggyBank, v: eur.format(T.collected), l: "Dons collectés", c: "from-brand-500 to-indigo-700 text-white", sub: "text-white/85", ic: "text-white/80" },
            { icon: GraduationCap, v: eur.format(T.distributed), l: "Redistribués", c: "from-teal-500 to-sky-700 text-white", sub: "text-white/85", ic: "text-white/80" },
            { icon: Users, v: String(T.sponsoredStudents), l: "Élèves parrainés", c: "from-pink-500 to-rose-500 text-white", sub: "text-white/85", ic: "text-white/80" },
            { icon: Heart, v: T.fundedLessons.toLocaleString("fr-FR"), l: "Cours financés", c: "from-amber-200 to-orange-300 text-ink", sub: "text-ink/80", ic: "text-ink/75" },
          ].map(({ icon: Icon, v, l, c, sub, ic }) => (
            <div key={l} className={`rounded-[2rem] bg-gradient-to-br p-6 shadow-md ${c}`}>
              <Icon className={`h-6 w-6 ${ic}`} />
              <p className="mt-6 font-display text-3xl font-extrabold">{v}</p>
              <p className={`mt-1 text-sm font-medium ${sub}`}>{l}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <section className="rounded-[2rem] border border-line bg-white p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-extrabold">6 derniers mois</h2>
              <div className="flex gap-4 text-sm font-semibold">
                <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-brand-500" /> Collecté</span>
                <span className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-teal-400" /> Versé</span>
              </div>
            </div>
            <div className="mt-8 flex h-64 items-end gap-3 sm:gap-6" role="img" aria-label="Dons collectés et versés par mois">
              {T.months.map((m) => (
                <div key={m.label} className="flex h-full flex-1 flex-col justify-end">
                  <div className="flex flex-1 items-end justify-center gap-1">
                    <div className="w-1/2 max-w-7 rounded-t-lg bg-brand-500" style={{ height: `${(m.collected / max) * 100}%` }} title={`Collecté : ${eur.format(m.collected)}`} />
                    <div className="w-1/2 max-w-7 rounded-t-lg bg-teal-400" style={{ height: `${(m.distributed / max) * 100}%` }} title={`Versé : ${eur.format(m.distributed)}`} />
                  </div>
                  <p className="mt-2 text-center text-xs font-bold text-muted">{m.label}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] border border-line bg-white p-7">
            <h2 className="text-2xl font-extrabold">Répartition</h2>
            <dl className="mt-6 space-y-5">
              <div>
                <dt className="flex justify-between text-sm font-semibold"><span>Dons → élèves parrainés</span><span>100 %</span></dt>
                <dd className="mt-2 h-3 rounded-full bg-gradient-to-r from-pink-500 to-rose-500" />
              </div>
              <div>
                <dt className="flex justify-between text-sm font-semibold"><span>Une heure d&apos;étude</span><span>26 €</span></dt>
                <dd className="mt-1 text-sm text-muted">offerte par la cagnotte</dd>
              </div>
              <div>
                <dt className="flex justify-between text-sm font-semibold"><span>Solde disponible</span><span>{eur.format(balance)}</span></dt>
                <dd className="mt-1 text-sm text-muted">≈ {Math.floor(balance / 26)} heures d&apos;étude à offrir</dd>
              </div>
              <div>
                <dt className="flex justify-between text-sm font-semibold"><span>Donateurs</span><span>{T.donors}</span></dt>
              </div>
            </dl>
            <Link
              href="/don"
              className="mt-8 flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-6 py-3 font-bold text-white shadow-lg shadow-pink-500/30"
            >
              <Heart className="h-5 w-5 fill-white" /> Faire un don
            </Link>
          </section>
        </div>

        <p className="mt-10 text-center text-sm text-muted">
          Chiffres réels, mis à jour automatiquement à chaque don et à chaque cours financé. Les dons en dollars ou en shekels sont comptés en équivalent euros.
        </p>
      </div>
    </>
  );
}
