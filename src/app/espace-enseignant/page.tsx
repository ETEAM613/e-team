import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Check, Clock, Eye, FileText, XCircle, Zap } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getTeacherRowByUser, toTeacher } from "@/lib/server/teachers";
import { setSosOptIn, takeSos } from "@/app/actions/sos";
import { query } from "@/lib/server/db";
import { openSosForTeacher } from "@/lib/server/sos";
import { btn } from "@/components/ui";
import TeacherProfileForm from "./TeacherProfileForm";
import AvailabilityEditor from "./AvailabilityEditor";
import LessonList from "@/components/LessonList";
import { getAvailability, getDayOverrides, teacherLessons } from "@/lib/server/lessons";
import CalendarEditor from "./CalendarEditor";
import LiveProposalForm from "./LiveProposalForm";
import LocalTime from "@/components/LocalTime";
import { teacherLives } from "@/lib/server/live";
import { cancelLive } from "@/app/actions/live";
import { TIMEZONES } from "@/lib/time";
import { addDaysKey, dateKey, normalizeTz, zonedParts } from "@/lib/time";
import { nowMs } from "@/lib/server/clock";
import { holyWindows } from "@/lib/server/shabbat";

export const metadata: Metadata = { title: "Espace enseignant" };

const STATUS = {
  draft: { icon: FileText, label: "Brouillon", text: "Complétez votre profil puis envoyez-le pour validation.", tone: "bg-surface text-ink" },
  pending: { icon: Clock, label: "En cours de vérification", text: "L'équipe e-team vérifie votre profil (diplômes et antécédents). Vous serez prévenu par e-mail.", tone: "bg-amber-50 text-amber-800" },
  approved: { icon: BadgeCheck, label: "Profil en ligne", text: "Votre profil est visible par les élèves.", tone: "bg-emerald-50 text-emerald-800" },
  rejected: { icon: XCircle, label: "Profil refusé", text: "Votre profil n'a pas été validé. Modifiez-le puis renvoyez-le.", tone: "bg-rose-50 text-rose-800" },
} as const;

const ago = (d: Date) => {
  const min = Math.max(1, Math.round((Date.now() - d.getTime()) / 60000));
  return min < 60 ? `il y a ${min} min` : "il y a plus d'une heure";
};

export default async function TeacherSpacePage({ searchParams }: { searchParams: Promise<{ sos?: string }> }) {
  const { sos } = await searchParams;
  const user = await requireUser("/espace-enseignant");

  if (user.role !== "enseignant") {
    return (
      <div className="container-page max-w-2xl py-16 text-center">
        <h1 className="text-3xl font-extrabold">Espace réservé aux enseignants</h1>
        <p className="mt-3 text-muted">Votre compte n&apos;est pas un compte enseignant. Pour enseigner sur e-team, contactez l&apos;équipe.</p>
        <Link href="/contact" className={`${btn.primary} mt-6`}>Nous contacter</Link>
      </div>
    );
  }

  const row = await getTeacherRowByUser(user.id);
  const [{ sos_opt_in }] = await query<{ sos_opt_in: number }>("SELECT sos_opt_in FROM users WHERE id = ?", [user.id]);
  const sosOn = !!sos_opt_in;
  const openSos = await openSosForTeacher(user);
  const myLives = row?.status === "approved" ? await teacherLives(row.id) : [];
  const availability = row ? [...(await getAvailability(row.id))] : [];
  const lessons = await teacherLessons(user.id);

  // Calendrier daté : 5 semaines à partir du dimanche de la semaine en cours (fuseau de l'enseignant)
  const tz = row?.timezone ?? "Europe/Paris";
  const todayParts = zonedParts(new Date(nowMs()), tz);
  const today = dateKey(todayParts);
  const firstSunday = addDaysKey(today, -todayParts.weekday);
  const weeks = Array.from({ length: 5 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDaysKey(firstSunday, w * 7 + d)));
  const overrides = row ? Object.fromEntries([...(await getDayOverrides(row.id))].map(([k, v]) => [k, [...v]])) : {};
  const holy: Record<string, string> = {};
  const rangeStart = new Date(nowMs() - 7 * 86400000);
  for (const w of holyWindows(tz, rangeStart, new Date(nowMs() + 40 * 86400000))) {
    for (let t = Math.floor(w.start / 3600000) * 3600000; t < w.end; t += 3600000) {
      const p = zonedParts(new Date(t), tz);
      holy[`${dateKey(p)}-${p.hour}`] = w.label;
    }
  }
  const booked: Record<string, string> = {};
  for (const l of lessons) {
    if (l.status !== "booked") continue;
    for (let t = l.startsAt.getTime(); t < l.startsAt.getTime() + l.durationMin * 60000; t += 30 * 60000) {
      const p = zonedParts(new Date(t), tz);
      booked[`${dateKey(p)}-${p.hour}`] = l.childName ?? l.studentName.split(" ")[0];
    }
  }
  const status = STATUS[row?.status ?? "draft"];
  const teacher = row ? toTeacher(row) : null;

  // Les 3 étapes pour être en ligne
  const profileDone = !!row?.photo && (row?.bio.trim().length ?? 0) >= 150 && (teacher?.subjects.length ?? 0) > 0;
  const hoursDone = availability.length > 0;
  const approved = row?.status === "approved";
  const steps = [
    { title: "Mon profil", text: profileDone ? "Photo et présentation remplies" : "Photo, présentation, matières", href: "#profil", done: profileDone, current: !profileDone },
    {
      title: "Mes disponibilités",
      text: hoursDone ? "Semaine type remplie" : row ? "Vos heures de cours chaque semaine" : "Après avoir enregistré votre profil",
      href: row ? "#disponibilites" : "#profil",
      done: hoursDone,
      current: profileDone && !hoursDone,
    },
    {
      title: "Validation par l'équipe",
      text: approved ? "Votre profil est en ligne" : row?.status === "pending" ? "En cours de vérification" : "Envoyez votre profil pour validation",
      href: "#profil",
      done: approved,
      current: profileDone && hoursDone && !approved,
    },
  ];

  return (
    <div className="container-page max-w-4xl py-12">
      <h1 className="text-4xl font-extrabold">Mon espace enseignant</h1>

      {/* Parcours en 3 étapes */}
      <ol className="mt-6 grid gap-3 sm:grid-cols-3">
        {steps.map((st, i) => (
          <li key={st.title}>
            <a
              href={st.href}
              className={`flex h-full gap-3 rounded-[1.5rem] border-2 p-4 transition ${
                st.done ? "border-emerald-200 bg-emerald-50" : st.current ? "border-brand-400 bg-white shadow-lg shadow-brand-500/10" : "border-line bg-white"
              }`}
            >
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-extrabold ${
                  st.done ? "bg-emerald-500 text-white" : st.current ? "bg-brand-500 text-white" : "bg-surface text-muted"
                }`}
              >
                {st.done ? <Check className="h-5 w-5" /> : i + 1}
              </span>
              <span>
                <span className="block font-extrabold">{st.title}</span>
                <span className="block text-xs text-muted">{st.text}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>

      <div className={`mt-6 flex gap-3 rounded-[1.5rem] p-5 ${status.tone}`}>
        <status.icon className="mt-0.5 h-6 w-6 shrink-0" />
        <div className="flex-1">
          <p className="font-extrabold">{status.label}</p>
          <p className="text-sm">{status.text}</p>
          {row?.status === "rejected" && row.admin_note && <p className="mt-2 text-sm font-semibold">Motif : {row.admin_note}</p>}
        </div>
        {row?.status === "approved" && (
          <Link href={`/enseignants/${row.slug}`} className="inline-flex items-center gap-1.5 self-center text-sm font-bold hover:underline">
            <Eye className="h-4 w-4" /> Voir ma fiche
          </Link>
        )}
      </div>

      {/* SOS : participation et demandes en attente */}
      <section id="sos" className="mt-4 scroll-mt-24 rounded-[1.5rem] border border-line bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 font-extrabold"><Zap className="h-5 w-5 text-rose-500" /> Je participe au SOS (cours immédiats)</p>
            <p className="text-sm text-muted">Un élève veut un cours de 30 min ou 1 h tout de suite : vous recevez un e-mail. Le premier enseignant qui accepte donne le cours, en vidéo, immédiatement.</p>
          </div>
          <div className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1">
            <form action={setSosOptIn.bind(null, true)}>
              <button className={`w-full rounded-full px-5 py-2 text-sm font-bold transition ${sosOn ? "bg-rose-500 text-white" : "text-muted hover:text-ink"}`}>Oui</button>
            </form>
            <form action={setSosOptIn.bind(null, false)}>
              <button className={`w-full rounded-full px-5 py-2 text-sm font-bold transition ${!sosOn ? "bg-ink text-white" : "text-muted hover:text-ink"}`}>Non</button>
            </form>
          </div>
        </div>
        {sosOn && row?.status !== "approved" && (
          <p className="mt-3 text-sm text-muted">Vous recevrez les demandes de cours immédiat dès que votre profil sera validé.</p>
        )}
        {sos === "deja-pris" && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">Cette demande a déjà été prise par un autre enseignant (ou a expiré).</p>
        )}
        {openSos.length > 0 && (
          <ul className="mt-4 space-y-3">
            {openSos.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-100">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-rose-600">⚡ {r.studentFirstName} veut un cours maintenant · {ago(r.createdAt)}</p>
                  <p className="mt-1 font-semibold">{r.durationMin === 60 ? "1 heure" : "30 minutes"}{r.question ? ` · ${r.question}` : ""}</p>
                </div>
                <form action={takeSos.bind(null, r.id)}>
                  <button className="rounded-full bg-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-rose-500/30 hover:bg-rose-600">
                    Je donne ce cours maintenant
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {row && (
        <>
          <section id="cours" className="mt-8 scroll-mt-24">
            <h2 className="text-2xl font-extrabold">Mes cours à venir</h2>
            <div className="mt-4">
              <LessonList lessons={lessons} as="teacher" empty="Aucun cours réservé pour le moment." />
            </div>
          </section>
          <section id="disponibilites" className="mt-8 scroll-mt-24 rounded-[2rem] border border-line bg-white p-6 sm:p-8">
            <h2 className="text-2xl font-extrabold">Mes disponibilités</h2>
            <p className="mt-1 text-sm text-muted">
              Les élèves réservent des cours de 30 min ou 1 h dans ces heures, jusqu&apos;à 5 semaines à l&apos;avance.
            </p>

            <h3 className="mt-6 text-lg font-extrabold">1. Ma semaine type</h3>
            <p className="mt-1 text-sm text-muted">Remplissez-la une fois : elle se répète automatiquement chaque semaine.</p>
            <div className="mt-4">
              <AvailabilityEditor initial={availability} timezone={row.timezone} />
            </div>

            <h3 className="mt-10 text-lg font-extrabold">2. Mon calendrier (5 prochaines semaines)</h3>
            <p className="mt-1 text-sm text-muted">
              Changez un jour précis sans toucher à la semaine type : ajoutez ou enlevez des heures, ou bloquez la journée (vacances, fête…).
            </p>
            <div className="mt-4">
              <CalendarEditor weeks={weeks} today={today} template={availability} overrides={overrides} booked={booked} holy={holy} />
            </div>
          </section>
          {row.status === "approved" && (
            <section id="direct" className="mt-8 scroll-mt-24 rounded-[2rem] border border-line bg-white p-6 sm:p-8">
              <h2 className="text-2xl font-extrabold">Mes cours en direct</h2>
              <p className="mt-1 text-sm text-muted">
                Des cours de groupe gratuits, ouverts à tous les élèves. Proposez une date et une heure : l&apos;équipe valide, puis le cours apparaît dans le
                programme. Le jour J, lancez-le depuis sa page (ouverture 10 minutes avant).
              </p>
              {myLives.length > 0 && (
                <ul className="mt-5 space-y-2">
                  {myLives.map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line p-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold">{l.title}</p>
                        <p className="text-sm text-muted"><LocalTime iso={l.startsAt.toISOString()} /> · {l.durationMin} min · {l.registered} inscrit{l.registered > 1 ? "s" : ""}</p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          l.status === "approved" ? "bg-emerald-50 text-emerald-700" : l.status === "pending" ? "bg-amber-50 text-amber-800" : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {l.status === "approved" ? "Publié" : l.status === "pending" ? "En attente de validation" : l.status === "rejected" ? `Refusé${l.adminNote ? ` : ${l.adminNote}` : ""}` : "Annulé"}
                      </span>
                      {l.status === "approved" && <Link href={`/direct/${l.id}`} className="text-sm font-bold text-brand-600 hover:underline">Ouvrir</Link>}
                      {(l.status === "approved" || l.status === "pending") && (
                        <form action={cancelLive.bind(null, l.id)}>
                          <button className="text-sm font-bold text-rose-600 hover:underline">Annuler</button>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-5">
                <LiveProposalForm placeLabel={TIMEZONES.find((t) => t.value === row.timezone)?.label ?? "votre heure"} />
              </div>
            </section>
          )}
          <h2 className="mt-10 text-2xl font-extrabold">Mon profil</h2>
        </>
      )}

      <div id="profil" className="scroll-mt-24" />
      <TeacherProfileForm
        gender={user.gender}
        approved={row?.status === "approved"}
        initial={{
          name: (teacher?.name ?? `${user.firstName} ${user.lastName}`).replace(/^Rav\s+/i, ""),
          photo: row?.photo ?? "",
          bio: teacher?.bio ?? "",
          timezone: row?.timezone ?? normalizeTz(user.timezone),
          subjects: teacher?.subjects ?? [],
          languages: teacher?.languages ?? ["Français"],
          levels: teacher?.levels ?? [],
          kids: (teacher?.accepts ?? []).some((a) => a === "garcon" || a === "fille"),
          callModes: teacher?.callModes ?? ["video"],
          phone: row?.phone ?? "",
        }}
      />
    </div>
  );
}
