import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Gift,
  HandCoins,
  Heart,
  HeartHandshake,
  Languages,
  MessageCircle,
  Mic,
  PhoneOff,
  Radio,
  Sparkles,
  Star,
  Users,
  Video,
  Zap,
} from "lucide-react";
import { FAQ } from "@/lib/data";
import { transparencyFigures } from "@/lib/server/transparency";
import { listTeachers } from "@/lib/server/teachers";
import { upcomingLives } from "@/lib/server/live";
import { toLiveItem } from "@/lib/live-item";
import { getCurrentUser } from "@/lib/server/auth";
import { subjectLabels } from "@/lib/subjects";
import ModulesGrid from "@/components/ModulesGrid";
import HeroSearch from "@/components/HeroSearch";
import Avatar from "@/components/Avatar";
import LocalTime from "@/components/LocalTime";
import Reveal from "@/components/Reveal";
import { btn, chip, eyebrow } from "@/components/ui";

const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

export default async function Home() {
  const user = await getCurrentUser();
  const [TRANSPARENCY, allTeachers, rawLives] = await Promise.all([
    transparencyFigures(),
    listTeachers(user?.gender ?? null),
    upcomingLives(user ? { id: user.id, gender: user.gender } : null),
  ]);
  const featuredTeachers = allTeachers.slice(0, 3);
  const sosTeachers = allTeachers.filter((t) => t.availableNow);
  const nextLive = rawLives[0] ? toLiveItem(rawLives[0]) : null;
  const showLiveTransparency = TRANSPARENCY.collected >= 500;

  return (
    <>
      {/* HERO */}
      <section className="mesh-dark relative overflow-hidden text-white">
        {/* Halos lumineux animés + grille subtile */}
        <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-70" aria-hidden />
        <div className="animate-aurora pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl" aria-hidden />
        <div className="animate-aurora pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-pink-500/20 blur-3xl [animation-delay:3s]" aria-hidden />

        <div className="container-page relative grid items-center gap-12 pb-28 pt-14 lg:grid-cols-[1.12fr_1fr] lg:pb-36 lg:pt-20">
          <div className="animate-hero">
            <p className="glass inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold">
              <Gift className="h-4 w-4 text-amber-300" /> Association RESONANCE ETERNELLE · l&apos;étude offerte à tous
            </p>
            <h1 className="mt-6 text-5xl font-extrabold leading-[0.98] sm:text-7xl">
              Son Rav, son moment, <span className="text-gradient">son étude.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">
              Étudiez la Torah en direct avec un Rav ou une enseignante vérifiés. Cours particuliers en vidéo, cours en direct gratuits,
              SOS en 1:1 et espaces dédiés aux femmes et aux enfants.
            </p>

            {/* Barre de recherche interactive */}
            <HeroSearch gender={user?.gender ?? null} />

            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
              <li className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-brand-300" /> Enseignants vérifiés</li>
              <li className="flex items-center gap-2"><Video className="h-4 w-4 text-brand-300" /> Vidéo intégrée au site</li>
              <li className="flex items-center gap-2"><Gift className="h-4 w-4 text-amber-300" /> Financé par des donateurs</li>
            </ul>
          </div>

          {/* Visuel produit : aperçu immersif de la salle de cours vidéo e-team */}
          <div className="animate-hero-delay relative mx-auto hidden w-full max-w-lg sm:block lg:max-w-none" aria-hidden>
            <div className="relative overflow-hidden rounded-[2rem] border border-white/15 bg-ink-soft/90 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl">
              {/* Barre supérieure de la salle */}
              <div className="flex items-center justify-between gap-2 pb-3.5">
                <div className="flex items-center gap-2">
                  <span className="live-dot !h-2 !w-2" />
                  <span className="text-xs font-bold text-white/90">En direct · Guemara — Bérakhot</span>
                </div>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80 ring-1 ring-white/15">
                  Salle e-team
                </span>
              </div>

              {/* Zone vidéo 1:1 */}
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-gradient-to-br from-brand-700 via-indigo-900 to-ink p-5 ring-1 ring-white/10">
                <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-pink-500/25 blur-2xl" />
                <div className="absolute -bottom-10 -left-10 h-44 w-44 rounded-full bg-amber-400/20 blur-2xl" />

                {/* Enseignant principal */}
                <div className="relative flex h-full flex-col justify-between">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
                      <BadgeCheck className="h-3.5 w-3.5 text-brand-300" /> Rav vérifié
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-400/30">
                      HD · Audio clair
                    </span>
                  </div>

                  {/* Carte texte / sujet étudié au centre */}
                  <div className="my-auto flex items-center gap-4">
                    <div className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-fuchsia-500 font-display text-2xl font-extrabold text-white shadow-lg ring-2 ring-white/25">
                      RD
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-lg font-extrabold text-white">Cours particulier 1:1</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/75">
                        <BookOpen className="h-3.5 w-3.5 text-amber-300" /> Explication pas à pas · questions en direct
                      </p>
                    </div>
                  </div>

                  {/* Vignette élève (Picture-in-Picture) */}
                  <div className="flex items-end justify-between">
                    <span className="rounded-lg bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-white/80 backdrop-blur-sm">
                      20:30 · 1 heure
                    </span>
                    <div className="flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 ring-1 ring-white/25 backdrop-blur-md">
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-amber-300 to-orange-400 text-xs font-extrabold text-ink">
                        Vous
                      </span>
                      <div className="text-left">
                        <p className="text-[11px] font-bold leading-tight text-white">Élève</p>
                        <p className="text-[10px] text-emerald-300">Connecté</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Barre de contrôles visio */}
              <div className="mt-3.5 flex items-center justify-between">
                <span className="text-xs font-medium text-white/60">Vidéo sécurisée intégrée</span>
                <div className="flex items-center gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white ring-1 ring-white/15">
                    <Mic className="h-4 w-4" />
                  </span>
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white ring-1 ring-white/15">
                    <Video className="h-4 w-4" />
                  </span>
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white ring-1 ring-white/15">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-rose-500 text-white shadow-md shadow-rose-500/30">
                    <PhoneOff className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </div>

            {/* Badge unique discret */}
            <div className="animate-float absolute -bottom-6 -left-4 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-ink shadow-xl shadow-black/25 ring-1 ring-line">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-pink-500 text-white shadow-md shadow-brand-500/25">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="text-sm">
                <p className="font-bold">1 clic · rien à installer</p>
                <p className="text-xs text-muted">1er cours offert par nos donateurs</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LES 2 ESPACES DÉDIÉS : ENFANTS & FEMMES */}
      <section className="container-page relative -mt-16 lg:-mt-20">
        <ModulesGrid hideWomen={user?.gender === "homme"} />
      </section>

      {/* EN CE MOMENT SUR E-TEAM : SOS (TEMPS RÉEL) + COURS EN DIRECT (GRATUIT) */}
      <section className="container-page pt-20">
        <Reveal>
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className={eyebrow}>En direct sur e-team</p>
              <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Étudier maintenant, ou rejoindre un cours de groupe</h2>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Panneau SOS — service temps réel */}
            <div className="relative flex flex-col justify-between overflow-hidden rounded-[2rem] border border-rose-200/80 bg-white p-7 shadow-lg shadow-rose-500/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-rose-500/10 sm:p-8">
              <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-rose-500/10 blur-3xl" aria-hidden />
              <div className="relative">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-600 ring-1 ring-rose-200/80">
                    <span className="live-dot !h-2 !w-2" /> SOS · 1:1 sans rendez-vous
                  </span>
                  <span className="text-xs font-semibold text-muted">Réponse immédiate</span>
                </div>

                <h3 className="mt-5 text-2xl font-extrabold sm:text-3xl">Besoin d&apos;un cours tout de suite ?</h3>
                <p className="mt-2 text-muted">
                  Choisissez 30 minutes ou 1 heure : le premier enseignant disponible lance la visio avec vous immédiatement.
                </p>

                {/* Enseignants réellement prêts pour SOS */}
                <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-surface p-4">
                  {sosTeachers.length > 0 ? (
                    <>
                      <div className="flex -space-x-2">
                        {sosTeachers.slice(0, 4).map((t) => (
                          <div key={t.id} className="rounded-xl ring-2 ring-white">
                            <Avatar name={t.name} gradient={t.gradient} size={38} photo={t.photo} />
                          </div>
                        ))}
                      </div>
                      <p className="text-sm font-bold text-ink">
                        {sosTeachers.length} enseignant{sosTeachers.length > 1 ? "s" : ""} prêt{sosTeachers.length > 1 ? "s" : ""} maintenant
                      </p>
                    </>
                  ) : (
                    <p className="text-sm font-semibold text-muted">
                      Les enseignants disponibles sont prévenus dès que vous lancez une demande.
                    </p>
                  )}
                </div>
              </div>

              <div className="relative mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/sos"
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-rose-500/25 transition hover:brightness-110"
                >
                  <Zap className="h-4 w-4 fill-white" /> Lancer un SOS (30 min ou 1 h)
                </Link>
              </div>
            </div>

            {/* Panneau Cours en direct — gratuit */}
            <div className="relative flex flex-col justify-between overflow-hidden rounded-[2rem] border border-teal-200/80 bg-white p-7 shadow-lg shadow-teal-500/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-teal-500/10 sm:p-8">
              <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-teal-500/10 blur-3xl" aria-hidden />
              <div className="relative">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3.5 py-1.5 text-xs font-bold text-teal-700 ring-1 ring-teal-200/80">
                    <Radio className="h-3.5 w-3.5" /> Cours en direct · 100 % gratuit
                  </span>
                  <span className="text-xs font-semibold text-muted">Ouvert à tous</span>
                </div>

                {nextLive ? (
                  <>
                    <h3 className="mt-5 text-2xl font-extrabold sm:text-3xl">{nextLive.title}</h3>
                    <p className="mt-2 line-clamp-2 text-muted">{nextLive.description}</p>
                    <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl bg-surface p-4">
                      <Avatar name={nextLive.teacherName} gradient={nextLive.teacherGradient} size={40} photo={nextLive.teacherPhoto} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-ink">{nextLive.teacherName}</p>
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-teal-700">
                          <Clock className="h-3.5 w-3.5" /> <LocalTime iso={nextLive.startsAt} /> · {nextLive.durationMin} min
                        </p>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <h3 className="mt-5 text-2xl font-extrabold sm:text-3xl">Des cours de groupe chaque semaine</h3>
                    <p className="mt-2 text-muted">
                      Matin, après-midi ou soir : rejoignez librement les cours collectifs en vidéo donnés par nos enseignants, sans aucun frais.
                    </p>
                    <div className="mt-5 flex items-center gap-3 rounded-2xl bg-surface p-4 text-sm font-semibold text-ink">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-700">
                        <Radio className="h-5 w-5" />
                      </span>
                      <span>Inscription en 1 clic · rappel automatique par e-mail avant le début du cours.</span>
                    </div>
                  </>
                )}
              </div>

              <div className="relative mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href={nextLive ? `/direct/${nextLive.id}` : "/cours-en-direct"}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-teal-500 to-sky-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-teal-500/20 transition hover:brightness-110"
                >
                  {nextLive ? "M'inscrire gratuitement" : "Voir le programme des lives"} <ArrowRight className="h-4 w-4" />
                </Link>
                {nextLive && (
                  <Link href="/cours-en-direct" className="text-sm font-bold text-teal-700 hover:underline">
                    Tout le programme
                  </Link>
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* APERÇU ENSEIGNANTS */}
      {featuredTeachers.length > 0 && (
        <section className="container-page pt-20">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className={eyebrow}>Enseignants vérifiés</p>
                <h2 className="mt-3 text-4xl font-extrabold sm:text-5xl">Étudiez avec un enseignant qui vous correspond</h2>
              </div>
              <Link href="/enseignants" className={`${btn.outline} !py-2.5 text-sm`}>
                Voir tous les enseignants <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {featuredTeachers.map((t) => (
                <Link
                  key={t.id}
                  href={`/enseignants/${t.id}`}
                  className="group flex flex-col rounded-[2rem] border border-line bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-brand-500/10"
                >
                  <div className="flex items-center gap-4">
                    <Avatar name={t.name} gradient={t.gradient} size={68} photo={t.photo} />
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-display text-lg font-extrabold text-ink group-hover:text-brand-600">
                        <span className="truncate">{t.name}</span>
                        {t.verified && <BadgeCheck className="h-5 w-5 shrink-0 text-brand-500" />}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted">
                        <Languages className="h-3.5 w-3.5" /> {t.languages.join(", ")}
                      </p>
                      {t.availableNow && (
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-600">
                          <Zap className="h-3 w-3" /> Disponible SOS
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {subjectLabels(t.subjects).slice(0, 3).map((s) => (
                      <span key={s} className={chip}>{s}</span>
                    ))}
                  </div>
                  <p className="mt-3 line-clamp-2 flex-1 text-sm leading-relaxed text-muted">{t.bio}</p>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-brand-600">
                    Voir le profil et les créneaux <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                  </span>
                </Link>
              ))}
            </div>
          </Reveal>
        </section>
      )}

      {/* BINÔME (séparé, discret) */}
      <Reveal className="container-page pt-16">
        <Link
          href="/binome"
          className="group flex flex-col gap-5 rounded-[2rem] border border-line bg-white p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-500/10 sm:flex-row sm:items-center sm:p-8"
        >
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/20">
            <Users className="h-7 w-7" />
          </span>
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold sm:text-2xl">Binôme — trouvez votre partenaire d&apos;étude</h2>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Gratuit</span>
            </div>
            <p className="mt-1 text-sm text-muted sm:text-base">Étudiez en havruta avec une personne de votre niveau. Il suffit d&apos;un compte e-team.</p>
          </div>
          <span className="inline-flex items-center gap-2 font-bold text-emerald-700">
            Voir les binômes <ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" />
          </span>
        </Link>
      </Reveal>

      {/* PARCOURS */}
      <section className="container-page py-24">
        <Reveal>
          <p className={eyebrow}>Comment ça marche</p>
          <h2 className="mt-3 max-w-3xl text-4xl font-extrabold sm:text-5xl">De la découverte à votre premier cours, en 4 étapes</h2>
          <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Compass, t: "Explorez", d: "Parcourez les enseignants et les cours librement, sans créer de compte.", c: "from-brand-500 to-indigo-600" },
              { icon: CalendarCheck, t: "Réservez", d: "Inscription rapide avec votre e-mail et un mot de passe.", c: "from-sky-500 to-blue-600" },
              { icon: Gift, t: "Étudiez", d: "Vos débuts sont financés par nos donateurs, avec l'enseignant de votre choix.", c: "from-pink-500 to-rose-500" },
              { icon: HandCoins, t: "Votre choix", d: "Parrainez l'étude d'un autre élève, ou faites-vous parrainer si vous en avez besoin.", c: "from-amber-400 to-orange-500" },
            ].map(({ icon: Icon, t, d, c }, i) => (
              <li
                key={t}
                className="relative rounded-3xl border border-line bg-white p-7 transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-brand-500/8"
              >
                <span className="absolute right-6 top-6 font-display text-5xl font-extrabold text-brand-100/80">{i + 1}</span>
                <span className={`relative grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-md ${c}`}>
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="relative mt-6 text-xl font-extrabold">{t}</h3>
                <p className="relative mt-2 leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      {/* SPONSORING : CHOIX A / B */}
      <section className="mesh-light border-y border-line py-24">
        <Reveal className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <p className={eyebrow}>L&apos;association e-team</p>
            <h2 className="mt-3 text-4xl font-extrabold sm:text-5xl">Personne ne reste sans étudier</h2>
            <p className="mt-4 text-lg text-muted">
              Chacun choisit : faire étudier quelqu&apos;un d&apos;autre, ou être parrainé. Dans les deux cas, vous continuez avec votre enseignant.
            </p>
          </div>
          <div className="mt-12 grid gap-5 lg:grid-cols-2">
            <div className="relative overflow-hidden rounded-[2rem] bg-ink p-8 text-white shadow-xl shadow-ink/15 transition-all duration-300 hover:-translate-y-1 sm:p-10">
              <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-500/40 blur-3xl" aria-hidden />
              <span className="relative inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-bold ring-1 ring-white/20">Option A</span>
              <h3 className="relative mt-5 text-3xl font-extrabold">Je parraine</h3>
              <p className="relative mt-3 text-white/75">
                Vous étudiez, et vous faites étudier un autre élève : vous gagnez double. Un seul don par mois, selon vos heures d&apos;étude.
              </p>
              <ul className="relative mt-6 space-y-3">
                {["5 niveaux : Argent, Or, Platine, Diamant, Diamant Prestige", "Reçu fiscal (CERFA) pour chaque don", "« Grâce à vous, 12 heures d'étude offertes ! »"].map((x) => (
                  <li key={x} className="flex gap-3"><CheckCircle2 className="h-5 w-5 shrink-0 text-brand-300" /> {x}</li>
                ))}
              </ul>
            </div>
            <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-pink-500 via-rose-500 to-orange-400 p-8 text-white shadow-xl shadow-rose-500/20 transition-all duration-300 hover:-translate-y-1 sm:p-10">
              <span className="inline-flex rounded-full bg-white/20 px-3 py-1 text-xs font-bold ring-1 ring-white/30">Option B</span>
              <h3 className="mt-5 text-3xl font-extrabold">Je me fais parrainer</h3>
              <p className="mt-3 text-white/90">
                Les moyens ne doivent jamais empêcher d&apos;étudier. Envoyez votre demande : l&apos;équipe vous recontacte.
              </p>
              <ul className="mt-6 space-y-3">
                {["Demande confidentielle", "Justificatif ou simple appel si besoin", "Heures d'étude offertes par la cagnotte"].map((x) => (
                  <li key={x} className="flex gap-3"><CheckCircle2 className="h-5 w-5 shrink-0" /> {x}</li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      {/* TRANSPARENCE */}
      <section className="container-page py-24">
        <Reveal>
          <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:items-center">
            <div>
              <p className={eyebrow}>Dons & transparence</p>
              <h2 className="mt-3 text-4xl font-extrabold sm:text-5xl">100 % des dons vont aux élèves</h2>
              <p className="mt-4 text-lg text-muted">
                Chaque don alimente la cagnotte qui finance l&apos;étude des élèves parrainés. Les comptes sont publics, mis à jour en temps réel.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/don" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-6 py-3 font-bold text-white shadow-lg shadow-pink-500/30 transition hover:brightness-110">
                  <Heart className="h-5 w-5 fill-white" /> Faire un don
                </Link>
                <Link href="/transparence" className={btn.outline}>Voir le tableau de transparence</Link>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {(showLiveTransparency
                ? [
                    { v: eur.format(TRANSPARENCY.collected), l: "collectés depuis le lancement", c: "from-brand-500 to-indigo-700 text-white", sub: "text-white/85" },
                    { v: String(TRANSPARENCY.sponsoredStudents), l: "élèves parrainés", c: "from-pink-500 to-rose-500 text-white", sub: "text-white/85" },
                    { v: TRANSPARENCY.fundedLessons.toLocaleString("fr-FR"), l: "cours financés", c: "from-teal-500 to-sky-700 text-white", sub: "text-white/85" },
                    { v: String(TRANSPARENCY.donors), l: "donateurs", c: "from-amber-200 to-orange-300 text-ink", sub: "text-ink/80" },
                  ]
                : [
                    { v: "100 %", l: "des dons reversés aux cours", c: "from-brand-500 to-indigo-700 text-white", sub: "text-white/85" },
                    { v: "26 €", l: "= 1 heure d'étude offerte", c: "from-pink-500 to-rose-500 text-white", sub: "text-white/85" },
                    { v: "66 %", l: "déductibles d'impôt (CERFA)", c: "from-teal-500 to-sky-700 text-white", sub: "text-white/85" },
                    { v: "Public", l: "comptes vérifiables à tout moment", c: "from-amber-200 to-orange-300 text-ink", sub: "text-ink/80" },
                  ]
              ).map((s) => (
                <div key={s.l} className={`rounded-3xl bg-gradient-to-br p-6 shadow-md transition-all duration-300 hover:-translate-y-1 ${s.c}`}>
                  <p className="font-display text-3xl font-extrabold sm:text-4xl">{s.v}</p>
                  <p className={`mt-1 text-sm font-medium ${s.sub}`}>{s.l}</p>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* VALEURS */}
      <section className="container-page">
        <Reveal>
          <div className="mesh-dark relative overflow-hidden rounded-[2.5rem] px-7 py-14 text-white shadow-2xl shadow-ink/15 sm:px-14">
            <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-45" aria-hidden />
            <div className="relative grid gap-12 lg:grid-cols-2 lg:items-center">
              <div>
                <h2 className="text-4xl font-extrabold sm:text-5xl">
                  Ne pas seulement écouter la Torah. <span className="text-gradient">L&apos;étudier, l&apos;intérioriser, la vivre.</span>
                </h2>
                <p className="mt-6 text-lg text-white/80">
                  La véritable étude, celle qui transforme, c&apos;est la relation de maître à élève. Même à distance, e-team la recrée.
                </p>
                <Link href="/a-propos" className={`${btn.light} mt-8`}>
                  Qui sommes-nous ? <ArrowRight className="h-5 w-5" />
                </Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { icon: Sparkles, t: "Poser ses questions", d: "Chaque question reçoit sa réponse." },
                  { icon: HeartHandshake, t: "Exprimer ses doutes", d: "Un espace de confiance, sans jugement." },
                  { icon: Star, t: "Une réponse personnalisée", d: "Un enseignant dédié qui vous connaît." },
                  { icon: Users, t: "Échanger et progresser", d: "Un suivi régulier pour avancer vraiment." },
                ].map(({ icon: Icon, t, d }) => (
                  <div key={t} className="glass rounded-3xl p-5 transition duration-300 hover:bg-white/12">
                    <Icon className="h-6 w-6 text-brand-300" />
                    <p className="mt-3 font-bold">{t}</p>
                    <p className="mt-1 text-sm text-white/70">{d}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* FAQ */}
      <section className="container-page pt-24">
        <Reveal>
          <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
            <div>
              <p className={eyebrow}>FAQ</p>
              <h2 className="mt-3 text-4xl font-extrabold sm:text-5xl">Questions fréquentes</h2>
              <p className="mt-4 text-muted">Une autre question ? <Link href="/contact" className="font-bold text-brand-600 hover:underline">Écrivez-nous</Link>.</p>
            </div>
            <div className="space-y-3">
              {FAQ.map((f) => (
                <details key={f.q} className="group rounded-3xl border border-line bg-white px-6 py-5 transition open:border-brand-200 open:shadow-lg open:shadow-brand-500/8">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold">
                    {f.q}
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface transition duration-200 group-open:rotate-180 group-open:bg-brand-500 group-open:text-white">
                      <ChevronDown className="h-4 w-4" />
                    </span>
                  </summary>
                  <p className="mt-3 leading-relaxed text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      {/* CTA FINAL */}
      <section className="container-page mt-24">
        <Reveal className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-[2rem] bg-gradient-to-br from-brand-500 via-brand-600 to-indigo-700 p-9 text-white shadow-xl shadow-brand-600/20 transition-all duration-300 hover:-translate-y-1">
            <h2 className="text-3xl font-extrabold">Prêt à commencer ?</h2>
            <p className="mt-2 text-white/85">Fixez votre créneau. Trouvez votre enseignant. Entamez votre parcours.</p>
            <Link href="/enseignants" className={`${btn.light} mt-7`}>
              Trouver mon enseignant <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
          <div className="rounded-[2rem] border border-line bg-white p-9 transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-brand-500/8">
            <h2 className="text-3xl font-extrabold">Vous enseignez la Torah ?</h2>
            <p className="mt-2 text-muted">Rejoignez e-team : réservations, rappels et liens de cours sont gérés pour vous.</p>
            <Link href="/devenir-enseignant" className={`${btn.dark} mt-7`}>
              Devenir enseignant <ArrowRight className="h-5 w-5" />
            </Link>
          </div>
        </Reveal>
      </section>
    </>
  );
}
