import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Ban, Check, Clock, Mail, Radio, RotateCcw, Star, Trash2, Users, X } from "lucide-react";
import { adminLives } from "@/lib/server/live";
import { adminCancelLive, setLiveStatus } from "@/app/actions/live";
import { setContactHandled } from "@/app/actions/contact";
import { requireAdmin } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { toTeacher, type TeacherRow } from "@/lib/server/teachers";
import { removeDemoTeachers, setTeacherStatus, setUserStatus } from "@/app/actions/account";
import Avatar from "@/components/Avatar";
import LocalTime from "@/components/LocalTime";
import { nowMs } from "@/lib/server/clock";
import { allLessons, lessonState } from "@/lib/server/lessons";
import { describe } from "@/lib/subjects";
import { chip, input } from "@/components/ui";

export const metadata: Metadata = { title: "Administration" };

type UserRow = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  gender: string;
  role: string;
  status: string;
  created_at: Date;
};

const dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" });

export default async function AdminPage() {
  const admin = await requireAdmin();
  const lessons = await allLessons();
  const monthStart = new Date(nowMs());
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const byTeacher = new Map<string, { name: string; done: number; minutes: number; absent: number; toConfirm: number; disputes: number }>();
  for (const l of lessons) {
    if (l.status !== "booked" || l.startsAt < monthStart || l.startsAt.getTime() > nowMs()) continue;
    const st = lessonState(l, nowMs());
    const m = byTeacher.get(l.teacherName) ?? { name: l.teacherName, done: 0, minutes: 0, absent: 0, toConfirm: 0, disputes: 0 };
    if (st.key === "done" || st.key === "early") {
      m.done++;
      m.minutes += st.minutes;
    } else if (st.key === "student_absent" || st.key === "teacher_absent") m.absent++;
    else if (st.key === "to_confirm") m.toConfirm++;
    if (l.teacherOutcome && l.studentOutcome && l.teacherOutcome !== l.studentOutcome) m.disputes++;
    byTeacher.set(l.teacherName, m);
  }
  const monthly = [...byTeacher.values()].sort((a, b) => b.done - a.done);
  const upcoming = lessons.filter((l) => l.status === "booked" && l.startsAt.getTime() + l.durationMin * 60000 > nowMs()).reverse();
  const [pending, approved, users, [{ demo }]] = await Promise.all([
    query<TeacherRow & { email: string | null }>(
      `SELECT t.*, u.email FROM teacher_profiles t LEFT JOIN users u ON u.id = t.user_id WHERE t.status = 'pending' ORDER BY t.updated_at`,
    ),
    query<TeacherRow>("SELECT * FROM teacher_profiles WHERE status = 'approved' ORDER BY is_demo, display_name"),
    query<UserRow>("SELECT id, email, first_name, last_name, gender, role, status, created_at FROM users WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 200"),
    query<{ demo: number }>("SELECT COUNT(*) AS demo FROM teacher_profiles WHERE is_demo = 1"),
  ]);
  const lives = await adminLives();
  const [{ reports }] = await query<{ reports: number }>("SELECT COUNT(*) AS reports FROM message_reports WHERE handled = 0");
  const contacts = await query<{ id: string; name: string; email: string; phone: string | null; subject: string; message: string; handled: number; created_at: Date }>(
    "SELECT * FROM contact_messages ORDER BY handled, created_at DESC LIMIT 50",
  );
  // Avis privés des élèves (lus uniquement ici, par les administrateurs)
  const feedback = await query<{ lesson_id: string; stars: number; comment: string; platform: string; created_at: Date; teacher: string; student: string }>(
    `SELECT f.lesson_id, f.stars, f.comment, f.platform, f.created_at, t.display_name AS teacher, CONCAT(u.first_name, ' ', u.last_name) AS student
       FROM lesson_feedback f JOIN teacher_profiles t ON t.id = f.teacher_profile_id JOIN users u ON u.id = f.student_id
      ORDER BY f.created_at DESC LIMIT 50`,
  );
  const avgByTeacher = new Map<string, { sum: number; n: number }>();
  for (const f of feedback) {
    const a = avgByTeacher.get(f.teacher) ?? { sum: 0, n: 0 };
    avgByTeacher.set(f.teacher, { sum: a.sum + f.stars, n: a.n + 1 });
  }

  const stats = [
    { label: "Inscrits", value: users.length, tone: "from-brand-500 to-indigo-700" },
    { label: "Profils à vérifier", value: pending.length, tone: "from-amber-400 to-orange-500" },
    { label: "Enseignants en ligne", value: approved.length, tone: "from-teal-400 to-sky-600" },
    { label: "Cours à venir", value: upcoming.length, tone: "from-rose-500 to-pink-600" },
  ];

  return (
    <div className="container-page py-12">
      <h1 className="text-4xl font-extrabold">Administration</h1>
      <p className="mt-2 text-muted">Validation des enseignants et gestion des comptes.</p>
      <Link href="/admin/statistiques" className="mr-2 mt-4 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-bold text-white hover:bg-slate-700">📊 Statistiques</Link>
      <Link href="/admin/parrainage" className="mr-2 mt-4 inline-flex items-center gap-2 rounded-full bg-pink-50 px-4 py-2 text-sm font-bold text-pink-700 hover:bg-pink-100">💝 Parrainage et cagnottes</Link>
      <Link href="/admin/paiements" className="mr-2 mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700 hover:bg-emerald-100">💳 Paiements et dons</Link>
      <Link href="/admin/recus" className="mr-2 mt-4 inline-flex items-center gap-2 rounded-full bg-pink-50 px-4 py-2 text-sm font-bold text-pink-700 hover:bg-pink-100">🧾 Reçus fiscaux</Link>
      <Link href="/admin/test-video" className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-2 text-sm font-bold text-brand-700 hover:bg-brand-100">🎥 Tester la vidéo</Link>
      <Link href="/admin/signalements" className={`ml-2 mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ${Number(reports) ? "bg-rose-600 text-white hover:bg-rose-700" : "bg-rose-50 text-rose-700 hover:bg-rose-100"}`}>🚩 Signalements{Number(reports) ? ` (${reports})` : ""}</Link>
      <Link href="/admin/comptes-test" className="ml-2 mt-4 inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-2 text-sm font-bold text-brand-700 hover:bg-brand-100">📱 Comptes pour Apple et Google</Link>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={`rounded-[1.5rem] bg-gradient-to-br p-5 text-white ${s.tone}`}>
            <p className="font-display text-4xl font-extrabold">{s.value}</p>
            <p className="text-sm text-white/85">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Récapitulatif par enseignant (mois en cours) */}
      <section className="mt-12">
        <h2 className="text-2xl font-extrabold">Cours du mois par enseignant</h2>
        <p className="mt-1 text-sm text-muted">Base du paiement des enseignants : 8 € par cours effectué. « À confirmer » = cours passé sans retour de l&apos;enseignant ni de l&apos;élève.</p>
        <div className="mt-4 overflow-x-auto rounded-[1.5rem] border border-line bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-5 py-3 font-bold">Enseignant</th>
                <th className="px-5 py-3 font-bold">Effectués</th>
                <th className="px-5 py-3 font-bold">Minutes</th>
                <th className="px-5 py-3 font-bold">Absences</th>
                <th className="px-5 py-3 font-bold">À confirmer</th>
                <th className="px-5 py-3 font-bold">Désaccords</th>
                <th className="px-5 py-3 font-bold">À payer</th>
              </tr>
            </thead>
            <tbody>
              {monthly.length === 0 && (
                <tr><td colSpan={7} className="px-5 py-6 text-center text-muted">Aucun cours ce mois-ci.</td></tr>
              )}
              {monthly.map((m) => (
                <tr key={m.name} className="border-t border-line">
                  <td className="px-5 py-3 font-semibold">{m.name}</td>
                  <td className="px-5 py-3">{m.done}</td>
                  <td className="px-5 py-3">{m.minutes}</td>
                  <td className="px-5 py-3">{m.absent}</td>
                  <td className="px-5 py-3">{m.toConfirm}</td>
                  <td className={`px-5 py-3 ${m.disputes ? "font-bold text-rose-600" : ""}`}>{m.disputes}</td>
                  <td className="px-5 py-3 font-extrabold">{m.done * 8} €</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Cours */}
      <section className="mt-12">
        <h2 className="text-2xl font-extrabold">Cours à venir</h2>
        <div className="mt-4 overflow-x-auto rounded-[1.5rem] border border-line bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-5 py-3 font-bold">Date</th>
                <th className="px-5 py-3 font-bold">Enseignant</th>
                <th className="px-5 py-3 font-bold">Élève</th>
                <th className="px-5 py-3 font-bold">Durée</th>
                <th className="px-5 py-3 font-bold">Sujet</th>
              </tr>
            </thead>
            <tbody>
              {upcoming.length === 0 && (
                <tr><td colSpan={5} className="px-5 py-6 text-center text-muted">Aucun cours à venir.</td></tr>
              )}
              {upcoming.map((l) => (
                <tr key={l.id} className="border-t border-line">
                  <td className="px-5 py-3 font-semibold"><Link href={`/cours/${l.id}`} className="hover:underline"><LocalTime iso={l.startsAt.toISOString()} /></Link></td>
                  <td className="px-5 py-3">{l.teacherName}</td>
                  <td className="px-5 py-3">{l.childName ? `${l.childName} (${l.studentName})` : l.studentName}{l.isTrial ? " · 1er cours" : ""}</td>
                  <td className="px-5 py-3">{l.durationMin === 30 ? "30 min" : "1 h"}</td>
                  <td className="px-5 py-3 text-muted">{l.subject ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-muted">{lessons.filter((l) => l.status === "booked").length} cours réservés et {lessons.filter((l) => l.status === "cancelled").length} annulés sur les 30 derniers jours et à venir.</p>
      </section>

      {/* Messages du formulaire de contact */}
      <section id="contact" className="mt-12 scroll-mt-24">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Mail className="h-6 w-6 text-brand-500" /> Messages de contact</h2>
        <p className="mt-1 text-sm text-muted">Chaque message est aussi envoyé par e-mail. Pour répondre, écrivez directement à l&apos;adresse de la personne.</p>
        {contacts.length === 0 && <p className="mt-4 rounded-2xl border border-dashed border-line bg-white p-6 text-center text-muted">Aucun message pour le moment.</p>}
        <div className="mt-4 space-y-3">
          {contacts.map((c) => (
            <article key={c.id} className={`rounded-[1.5rem] border bg-white p-5 ${c.handled ? "border-line opacity-60" : "border-brand-200"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="text-sm">
                  <span className="font-extrabold">{c.name}</span> · <a href={`mailto:${c.email}`} className="font-semibold text-brand-600 hover:underline">{c.email}</a>
                  {c.phone ? ` · ${c.phone}` : ""} · <span className="text-muted">{c.subject}</span> · <span className="text-muted"><LocalTime iso={new Date(c.created_at).toISOString()} /></span>
                </p>
                <form action={setContactHandled.bind(null, c.id, !c.handled)}>
                  <button className="rounded-full bg-surface px-3 py-1 text-xs font-bold hover:bg-line">{c.handled ? "Marquer non traité" : "✓ Marquer traité"}</button>
                </form>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm">{c.message}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Cours en direct : propositions à valider et programme */}
      <section id="direct" className="mt-12 scroll-mt-24">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Radio className="h-6 w-6 text-teal-500" /> Cours en direct</h2>
        <h3 className="mt-4 font-extrabold">Propositions à valider</h3>
        {lives.pending.length === 0 && <p className="mt-2 rounded-2xl border border-dashed border-line bg-white p-5 text-center text-muted">Aucune proposition en attente.</p>}
        <div className="mt-2 space-y-3">
          {lives.pending.map((l) => (
            <article key={l.id} className="rounded-[1.5rem] border border-line bg-white p-5">
              <p className="font-extrabold">{l.title} <span className="text-sm font-semibold text-muted">· {l.teacherName} · {l.audience === "homme" ? "Hommes" : "Femmes"}</span></p>
              <p className="text-sm text-muted"><LocalTime iso={l.startsAt.toISOString()} /> · {l.durationMin} min</p>
              <p className="mt-2 whitespace-pre-line text-sm">{l.description}</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <form action={setLiveStatus.bind(null, l.id, "approved")}>
                  <button className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-5 py-2 text-sm font-bold text-white hover:bg-emerald-600"><Check className="h-4 w-4" /> Valider et publier</button>
                </form>
                <form action={setLiveStatus.bind(null, l.id, "rejected")} className="flex flex-1 flex-wrap items-center gap-2">
                  <input name="note" placeholder="Motif du refus (envoyé à l'enseignant)" className={`${input} !py-2 min-w-56 flex-1 text-sm`} />
                  <button className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-5 py-2 text-sm font-bold text-rose-700 hover:bg-rose-100"><X className="h-4 w-4" /> Refuser</button>
                </form>
              </div>
            </article>
          ))}
        </div>
        <h3 className="mt-6 font-extrabold">Programme publié</h3>
        {lives.upcoming.length === 0 && <p className="mt-2 rounded-2xl border border-dashed border-line bg-white p-5 text-center text-muted">Aucun cours en direct programmé.</p>}
        <ul className="mt-2 space-y-2">
          {lives.upcoming.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-4 text-sm">
              <Link href={`/direct/${l.id}`} className="min-w-0 flex-1 font-bold hover:underline">{l.title}</Link>
              <span className="text-muted">{l.teacherName} · {l.audience === "homme" ? "Hommes" : "Femmes"} · <LocalTime iso={l.startsAt.toISOString()} /> · {l.registered} inscrit{l.registered > 1 ? "s" : ""}</span>
              <form action={adminCancelLive.bind(null, l.id)}>
                <button className="font-bold text-rose-600 hover:underline">Annuler</button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      {/* Avis des élèves : administrateurs uniquement */}
      <section className="mt-12">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Star className="h-6 w-6 fill-amber-400 text-amber-400" /> Avis des élèves</h2>
        <p className="mt-1 text-sm text-muted">🔒 Visibles uniquement par les administrateurs : ni les enseignants, ni le public ne les voient.</p>
        {avgByTeacher.size > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {[...avgByTeacher.entries()].map(([name, a]) => (
              <span key={name} className="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-bold text-amber-800">
                {name} : {(a.sum / a.n).toFixed(1).replace(".", ",")} ★ ({a.n} avis)
              </span>
            ))}
          </div>
        )}
        {feedback.length === 0 && <p className="mt-4 rounded-2xl border border-dashed border-line bg-white p-6 text-center text-muted">Aucun avis pour le moment.</p>}
        <div className="mt-4 space-y-3">
          {feedback.map((f) => (
            <article key={f.lesson_id} className="rounded-[1.5rem] border border-line bg-white p-5">
              <p className="text-sm">
                <span className="font-extrabold">{f.student}</span> <span className="text-muted">sur</span> <span className="font-extrabold">{f.teacher}</span>{" "}
                <span className="text-amber-500">{"★".repeat(f.stars)}<span className="text-line">{"★".repeat(5 - f.stars)}</span></span>{" "}
                <Link href={`/cours/${f.lesson_id}`} className="text-xs font-semibold text-muted hover:underline">voir le cours</Link>
              </p>
              {f.comment && <p className="mt-2 whitespace-pre-line text-sm"><span className="font-bold">Cours : </span>{f.comment}</p>}
              {f.platform && <p className="mt-1 whitespace-pre-line text-sm text-brand-700"><span className="font-bold">Plateforme : </span>{f.platform}</p>}
            </article>
          ))}
        </div>
      </section>

      {/* Enseignants à vérifier */}
      <section className="mt-12">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Clock className="h-6 w-6 text-amber-500" /> Profils à vérifier</h2>
        <p className="mt-1 text-sm text-muted">Vérifiez les diplômes et les antécédents avant de valider.</p>
        {pending.length === 0 && <p className="mt-4 rounded-2xl border border-dashed border-line bg-white p-6 text-center text-muted">Aucun profil en attente.</p>}
        <div className="mt-4 space-y-4">
          {pending.map((row) => {
            const t = toTeacher(row);
            return (
              <article key={row.id} className="rounded-[1.5rem] border border-line bg-white p-6">
                <div className="flex flex-wrap items-start gap-4">
                  <Avatar name={t.name} gradient={t.gradient} size={96} photo={t.photo} />
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-extrabold">{t.name}</p>
                    <p className="text-sm text-muted">{row.email} · {t.gender === "homme" ? "Homme" : "Femme"} · {row.country}{row.phone ? ` · ${row.phone}` : ""}{!t.photo ? " · ⚠️ sans photo" : ""}</p>
                    <p className="mt-1 whitespace-pre-line text-sm text-ink/80">{t.bio}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {describe(t.subjects).map((s) => (
                        <span key={s.id} className={chip} title={s.details}>{s.label}{s.details ? ` : ${s.details}` : ""}</span>
                      ))}
                      {t.accepts.includes("garcon") && <span className="rounded-full bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">Garçons</span>}
                      {t.accepts.includes("fille") && <span className="rounded-full bg-pink-50 px-2.5 py-1 text-xs font-semibold text-pink-700">Filles</span>}
                    </div>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-line pt-4">
                  <form action={setTeacherStatus.bind(null, row.id, "approved")}>
                    <button className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-600">
                      <Check className="h-4 w-4" /> Valider et mettre en ligne
                    </button>
                  </form>
                  <form action={setTeacherStatus.bind(null, row.id, "rejected")} className="flex flex-1 flex-wrap items-center gap-2">
                    <input name="note" placeholder="Motif du refus (visible par l'enseignant)" className={`${input} !py-2 min-w-56 flex-1 text-sm`} />
                    <button className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-5 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-100">
                      <X className="h-4 w-4" /> Refuser
                    </button>
                  </form>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Enseignants en ligne */}
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="flex items-center gap-2 text-2xl font-extrabold"><BadgeCheck className="h-6 w-6 text-teal-500" /> Enseignants en ligne</h2>
          {Number(demo) > 0 && (
            <form action={removeDemoTeachers}>
              <button className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-100">
                <Trash2 className="h-4 w-4" /> Supprimer les {Number(demo)} profils de démonstration
              </button>
            </form>
          )}
        </div>
        <div className="mt-4 overflow-hidden rounded-[1.5rem] border border-line bg-white">
          {approved.map((row) => (
            <div key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 last:border-0">
              <span>
                <Link href={`/enseignants/${row.slug}`} className="font-bold hover:underline">{row.display_name}</Link>
                <span className="ml-2 text-sm text-muted">{row.gender === "homme" ? "Homme" : "Femme"}</span>
                {row.is_demo ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">Démo</span> : null}
              </span>
              <form action={setTeacherStatus.bind(null, row.id, "rejected")}>
                <button className="text-sm font-bold text-rose-600 hover:underline">Retirer du site</button>
              </form>
            </div>
          ))}
        </div>
      </section>

      {/* Utilisateurs */}
      <section className="mt-12">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold"><Users className="h-6 w-6 text-brand-500" /> Comptes</h2>
        <div className="mt-4 overflow-x-auto rounded-[1.5rem] border border-line bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-5 py-3 font-bold">Nom</th>
                <th className="px-5 py-3 font-bold">E-mail</th>
                <th className="px-5 py-3 font-bold">Genre</th>
                <th className="px-5 py-3 font-bold">Type</th>
                <th className="px-5 py-3 font-bold">Inscrit le</th>
                <th className="px-5 py-3 font-bold">Statut</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t border-line">
                  <td className="px-5 py-3 font-semibold">{u.first_name} {u.last_name}</td>
                  <td className="px-5 py-3 text-muted">{u.email}</td>
                  <td className="px-5 py-3">{u.gender === "homme" ? "Homme" : "Femme"}</td>
                  <td className="px-5 py-3 capitalize">{u.role}</td>
                  <td className="px-5 py-3 text-muted">{dateFmt.format(new Date(u.created_at))}</td>
                  <td className="px-5 py-3">
                    {u.id === admin.id ? (
                      <span className="text-muted">Vous</span>
                    ) : u.status === "active" ? (
                      <form action={setUserStatus.bind(null, u.id, "suspended")}>
                        <button className="inline-flex items-center gap-1 font-bold text-rose-600 hover:underline"><Ban className="h-4 w-4" /> Suspendre</button>
                      </form>
                    ) : (
                      <form action={setUserStatus.bind(null, u.id, "active")}>
                        <button className="inline-flex items-center gap-1 font-bold text-emerald-600 hover:underline"><RotateCcw className="h-4 w-4" /> Réactiver</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
