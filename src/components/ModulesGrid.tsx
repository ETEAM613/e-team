import Link from "next/link";
import { ArrowUpRight, Baby, Compass, HeartHandshake, Lock } from "lucide-react";

function Tag({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
        dark ? "bg-ink/10 text-ink" : "bg-white/20 text-white ring-1 ring-white/25"
      }`}
    >
      {children}
    </span>
  );
}

function Arrow() {
  return (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink shadow-sm transition duration-300 group-hover:rotate-45">
      <ArrowUpRight className="h-5 w-5" />
    </span>
  );
}

/** Les 2 espaces dédiés mis en avant juste sous le Hero (Enfants & Femmes). */
export default function ModulesGrid({ hideWomen = false }: { hideWomen?: boolean }) {
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {/* Espace Enfants */}
      <Link
        href="/enfants"
        className="group relative flex min-h-[290px] flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br from-amber-200 via-amber-300 to-orange-300 p-7 text-ink shadow-xl shadow-amber-900/10 ring-1 ring-amber-400/40 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-amber-500/20 sm:p-9"
      >
        <div className="absolute -right-14 -bottom-14 h-56 w-56 rounded-full bg-white/45 blur-3xl transition duration-500 group-hover:scale-110" aria-hidden />
        <div className="relative flex items-start justify-between gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/60 ring-1 ring-white/75 backdrop-blur-sm">
            <Baby className="h-7 w-7" />
          </span>
          <Arrow />
        </div>
        <div className="relative mt-auto pt-8">
          <Tag dark>Comptes gérés par les parents</Tag>
          <h2 className="mt-4 text-3xl font-extrabold sm:text-4xl">Espace Enfants</h2>
          <p className="mt-2 max-w-md text-ink/80">
            Kodech, lecture de l&apos;hébreu, Paracha, préparation Bar et Bat-Mitsva : des bases solides avec des enseignants pédagogues.
          </p>
          <div className="mt-5 flex flex-wrap gap-2" aria-hidden>
            {["Kodech", "Lecture", "Paracha", "Bar & Bat-Mitsva"].map((f) => (
              <span key={f} className="rounded-full bg-white/75 px-3 py-1 text-xs font-bold text-ink shadow-xs">
                {f}
              </span>
            ))}
          </div>
        </div>
      </Link>

      {/* Espace Femmes (masqué pour un compte homme connecté) */}
      {hideWomen ? (
        <Link
          href="/enseignants"
          className="group relative flex min-h-[290px] flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-500 via-brand-600 to-indigo-800 p-7 text-white shadow-xl shadow-brand-900/15 ring-1 ring-white/15 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-brand-600/25 sm:p-9"
        >
          <div className="absolute -right-14 -top-14 h-56 w-56 rounded-full bg-pink-400/25 blur-3xl transition duration-500 group-hover:scale-110" aria-hidden />
          <div className="relative flex items-start justify-between gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
              <Compass className="h-7 w-7" />
            </span>
            <Arrow />
          </div>
          <div className="relative mt-auto pt-8">
            <Tag>Filtres avancés</Tag>
            <h2 className="mt-4 text-3xl font-extrabold sm:text-4xl">Tous nos Rabbanim</h2>
            <p className="mt-2 max-w-md text-white/85">
              Affinez par traité de Guemara, partie de Halakha, niveau, langue et créneaux disponibles.
            </p>
            <div className="mt-5 flex flex-wrap gap-2" aria-hidden>
              {["Guemara", "Halakha", "Paracha", "Moussar"].map((f) => (
                <span key={f} className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-brand-700">
                  {f}
                </span>
              ))}
            </div>
          </div>
        </Link>
      ) : (
        <Link
          href="/femmes"
          className="group relative flex min-h-[290px] flex-col overflow-hidden rounded-[2rem] bg-gradient-to-br from-pink-500 via-rose-500 to-fuchsia-700 p-7 text-white shadow-xl shadow-pink-900/15 ring-1 ring-white/15 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-pink-500/25 sm:p-9"
        >
          <div className="absolute -right-14 -top-14 h-56 w-56 rounded-full bg-amber-200/25 blur-3xl transition duration-500 group-hover:scale-110" aria-hidden />
          <div className="relative flex items-start justify-between gap-4">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
              <HeartHandshake className="h-7 w-7" />
            </span>
            <Arrow />
          </div>
          <div className="relative mt-auto pt-8">
            <Tag><Lock className="h-3 w-3" /> Réservé aux femmes</Tag>
            <h2 className="mt-4 text-3xl font-extrabold sm:text-4xl">Espace Femmes</h2>
            <p className="mt-2 max-w-md text-white/90">
              Apprendre entre femmes en toute simplicité, avec des enseignantes qualifiées, y compris en journée.
            </p>
            <div className="mt-5 flex flex-wrap gap-2" aria-hidden>
              {["Halakha", "Vie juive", "Paracha", "Émouna"].map((f) => (
                <span key={f} className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/25">
                  {f}
                </span>
              ))}
            </div>
          </div>
        </Link>
      )}
    </div>
  );
}
