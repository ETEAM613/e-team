import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { BarChart3, ChevronLeft, KeyRound, Mail, MessageCircle, Phone } from "lucide-react";
import { setUserStatus } from "@/app/actions/account";
import { sendResetLink, setTeacherSos } from "@/app/actions/admin";
import { declineRequest } from "@/app/actions/engagement";
import { adminChargeNow, adminRetry } from "@/app/actions/payments";
import Avatar from "@/components/Avatar";
import { BILLING_CYCLES, formatHours, money, sponsorAmount, tierOf } from "@/lib/engagement";
import { planLabel } from "@/lib/plan";
import { getPerson, personLog, readRequest, situationOf } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import { nowMs } from "@/lib/server/clock";
import { query } from "@/lib/server/db";
import { engagementOf, planFigures } from "@/lib/server/engagement";
import { lessonsWhere } from "@/lib/server/lessons";
import { childrenOf } from "@/lib/server/my-account";
import { donationsOf, sponsorLines } from "@/lib/server/payments";
import { toPlan } from "@/lib/server/plan";
import { stripeEnabled } from "@/lib/server/stripe";
import { toTeacher, type TeacherRow } from "@/lib/server/teachers";
import { describe } from "@/lib/subjects";
import { TIMEZONES } from "@/lib/time";
import ConfirmButton from "../../ConfirmButton";
import DonationList from "../../DonationList";
import LessonList from "../../LessonList";
import TeacherReview from "../../TeacherReview";
import { ago, Badge, Empty, Panel, shortDay, smallBtn, Tabs } from "../../ui";
import { BookForm, InfosForm, NoteForm, WriteForm } from "./Forms";
import PlanForm from "./PlanForm";

export const metadata: Metadata = { title: "Fiche" };

/** Numéro international pour WhatsApp (un numéro sans indicatif : 06 et 07 en France, 05 en Israël). */
function waNumber(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+")) return d;
  if (d.startsWith("00")) return d.slice(2);
  if (/^0[67]\d{8}$/.test(d)) return `33${d.slice(1)}`;
  if (/^05\d{8}$/.test(d)) return `972${d.slice(1)}`;
  return null;
}

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="rounded-2xl bg-surface p-4"><p className="text-sm text-muted">{label}</p><p className="mt-0.5 break-words font-bold">{children}</p></div>
);
const TEACHER_STATUS: Record<string, { label: string; tone: "green" | "amber" | "rose" | "grey" }> = {
  approved: { label: "En ligne", tone: "green" },
  pending: { label: "À vérifier", tone: "amber" },
  rejected: { label: "Refusé ou retiré du site", tone: "rose" },
  draft: { label: "Profil pas terminé", tone: "grey" },
};

export default async function PersonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ onglet?: string }> }) {
  const admin = await requireAdmin();
  const { id } = await params;
  const p = /^[0-9a-f-]{36}$/i.test(id) ? await getPerson(id) : null;
  if (!p) notFound();
  const now = nowMs();
  const [teacher] = await query<TeacherRow>("SELECT * FROM teacher_profiles WHERE user_id = ?", [p.id]);
  const student = p.role === "eleve";
  const tabs = [
    ...(student ? [{ id: "formule", label: "Cours offerts et paiement" }] : []),
    ...(teacher ? [{ id: "profil", label: "Profil enseignant" }] : []),
    { id: "cours", label: "Cours" },
    { id: "infos", label: "Coordonnées et e-mail" },
    { id: "historique", label: "Historique" },
  ];
  const asked = (await searchParams).onglet;
  const tab = tabs.some((t) => t.id === asked) ? asked! : tabs[0].id;
  const s = situationOf(p);
  const phone = p.phone || teacher?.phone || "";
  const wa = waNumber(phone);

  return (
    <>
      <Link href="/admin/personnes" className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink"><ChevronLeft className="h-4 w-4" /> Personnes</Link>
      <section className="mt-3 rounded-3xl border border-line bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={`${p.first_name} ${p.last_name}`} gradient={p.gender === "homme" ? "from-brand-500 to-indigo-700" : "from-pink-500 to-rose-600"} size={72} photo={p.photo || teacher?.photo} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-extrabold sm:text-3xl">{p.first_name} {p.last_name}</h1>
            <p className="break-words text-muted">{p.email}{phone ? ` · ${phone}` : " · pas de téléphone"}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone={s.tone}>{s.label}</Badge>
              {p.status === "suspended" && <Badge tone="rose">Compte suspendu</Badge>}
              {!!p.is_test && <Badge tone="grey">Compte d&apos;essai</Badge>}
            </div>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className={`${smallBtn} bg-emerald-600 text-white hover:bg-emerald-700`}><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
          {phone && <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={`${smallBtn} border border-line hover:border-ink`}><Phone className="h-4 w-4" /> Appeler</a>}
          {p.role !== "admin" && <Link href={`/admin/messagerie/${p.id}`} className={`${smallBtn} bg-ink text-white`}><Mail className="h-4 w-4" /> Écrire dans sa messagerie</Link>}
          <Link href={`/admin/statistiques/fiche?u=${p.id}`} className={`${smallBtn} border border-line hover:border-ink`}><BarChart3 className="h-4 w-4" /> Ses visites</Link>
          <ConfirmButton action={sendResetLink.bind(null, p.id)} sure="Lui envoyer le lien par e-mail ?" className={`${smallBtn} border border-line hover:border-ink`}><KeyRound className="h-4 w-4" /> Nouveau mot de passe</ConfirmButton>
          {p.id !== admin.id && p.role !== "admin" && (p.status === "active" ? (
            <ConfirmButton action={setUserStatus.bind(null, p.id, "suspended")} sure="Suspendre ? Cette personne ne pourra plus se connecter." className={`${smallBtn} text-rose-700 hover:bg-rose-50`}>Suspendre</ConfirmButton>
          ) : (
            <ConfirmButton action={setUserStatus.bind(null, p.id, "active")} sure="Rouvrir ce compte ?" className={`${smallBtn} bg-emerald-50 text-emerald-800`}>Réactiver</ConfirmButton>
          ))}
        </div>
      </section>

      <Tabs current={tab} tabs={tabs.map((t) => ({ ...t, href: `/admin/personnes/${p.id}?onglet=${t.id}` }))} />
      {tab === "formule" && <PlanTab p={p} />}
      {tab === "profil" && teacher && <TeacherTab row={teacher} />}
      {p.role === "enseignant" && !teacher && (
        <Panel title="Pas encore de profil enseignant"><Link href={`/admin/personnes/${p.id}/enseignant`} className={`${smallBtn} bg-ink text-white`}>Remplir son profil</Link></Panel>
      )}
      {tab === "cours" && <LessonsTab p={p} teacher={teacher} now={now} />}
      {tab === "infos" && (
        <>
          <Panel title="Coordonnées">
            <InfosForm userId={p.id} canGender={student} canEmail={p.role !== "admin"} infos={{ first: p.first_name, last: p.last_name, email: p.email, phone: p.phone ?? "", city: p.city ?? "", gender: p.gender, timezone: p.timezone }} />
          </Panel>
          <Panel>
            <div className="grid gap-3 sm:grid-cols-3">
              <Fact label="Inscription">{shortDay(p.created_at)}</Fact>
              <Fact label="Dernière visite">{ago(p.last_seen_at, now)}</Fact>
              <Fact label="Langues">{p.languages?.split(",").join(", ") || "—"}</Fact>
            </div>
          </Panel>
          <Panel id="ecrire" title="Envoyer un e-mail à la place" text="La réponse arrivera sur la boîte e-mail de e-team."><WriteForm userId={p.id} /></Panel>
          <Panel title="Note de l'équipe" text="Visible seulement ici, jamais par la personne."><NoteForm userId={p.id} note={p.plan_note ?? ""} /></Panel>
        </>
      )}
      {tab === "historique" && <LogTab id={p.id} />}
    </>
  );
}

type P = NonNullable<Awaited<ReturnType<typeof getPerson>>>;

async function PlanTab({ p }: { p: P }) {
  const plan = toPlan(p);
  const [info, donations, [line]] = await Promise.all([
    engagementOf({ id: p.id, role: "eleve", timezone: p.timezone }),
    donationsOf(p.id, p.email),
    p.engagement === "sponsor" ? sponsorLines(p.id) : [],
  ]);
  const figures = planFigures(info);
  const request = readRequest(p.sponsor_request);
  return (
    <>
      {p.engagement === "waiting" && request && (
        <section className="mt-6 rounded-3xl bg-amber-50 p-5 sm:p-7">
          <h2 className="text-xl font-extrabold">Demande à être parrainé(e)</h2>
          <p className="mt-1 text-sm">{request.situation}{request.phone ? ` · ${request.phone}` : ""} · demande du {shortDay(p.engagement_at)}</p>
          <p className="mt-3 whitespace-pre-line rounded-2xl bg-white p-4">« {request.message} »</p>
          <p className="mt-3 text-sm font-semibold">Pour accepter : choisissez ses cours offerts juste en dessous, puis « Enregistrer ».</p>
          <div className="mt-3"><ConfirmButton action={declineRequest.bind(null, p.id)} sure="Refuser et prévenir par e-mail ?" className={`${smallBtn} bg-white text-rose-700`}>Refuser la demande</ConfirmButton></div>
        </section>
      )}
      {p.engagement === "sponsored" && (
        <Panel title="Où en est sa formule" text={plan ? planLabel(plan) : undefined}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Fact label="Offert">{figures.granted}</Fact>
            <Fact label="Utilisé">{figures.used}</Fact>
            <Fact label="Reste">{figures.left}</Fact>
          </div>
        </Panel>
      )}
      {line && (
        <Panel title="Ses prélèvements">
          <div className="grid gap-3 sm:grid-cols-2">
            <Fact label="Niveau">{tierOf(line.tier)?.name} ×{line.tier}</Fact>
            <Fact label="Rythme">{BILLING_CYCLES.find((c) => c.value === line.cycle)?.label}</Fact>
            <Fact label="Carte">{line.card ?? "Pas encore enregistrée"}</Fact>
            <Fact label="Pas encore prélevé">{formatHours(line.openMinutes)} · {money(sponsorAmount(line.openMinutes, line.tier, line.currency), line.currency)}</Fact>
          </div>
          {line.lastStatus === "failed" && <p className="mt-3 rounded-2xl bg-rose-50 p-4 text-sm font-semibold text-rose-800">Le dernier prélèvement a échoué{line.lastError ? ` : ${line.lastError}` : ""}</p>}
          {stripeEnabled() && line.card && (line.lastStatus === "failed" || line.openMinutes > 0) && (
            <div className="mt-4">
              <ConfirmButton action={(line.lastStatus === "failed" ? adminRetry : adminChargeNow).bind(null, p.id)} sure={`Prélever sur sa carte${line.lastStatus === "failed" ? "" : ` ${money(sponsorAmount(line.openMinutes, line.tier, line.currency), line.currency)}`} ?`} className={`${smallBtn} bg-ink text-white`}>{line.lastStatus === "failed" ? "Réessayer le prélèvement" : "Prélever maintenant"}</ConfirmButton>
            </div>
          )}
        </Panel>
      )}
      <Panel title="Régler sa situation" text="Même si la personne n'a rien demandé. Vous pouvez changer, enlever ou remettre à tout moment.">
        <PlanForm userId={p.id} plan={plan} engagement={p.engagement} tier={p.sponsor_tier} />
      </Panel>
      <Panel title="Ses versements"><DonationList donations={donations} who={false} /></Panel>
    </>
  );
}

async function TeacherTab({ row }: { row: TeacherRow }) {
  const t = toTeacher(row);
  const st = TEACHER_STATUS[row.status];
  const reviews = await query<{ lesson_id: string; stars: number; comment: string }>("SELECT lesson_id, stars, comment FROM lesson_feedback WHERE teacher_profile_id = ? ORDER BY created_at DESC LIMIT 30", [row.id]);
  return (
    <>
      <Panel title="Son profil">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={st.tone}>{st.label}</Badge>
          {!t.photo && <Badge tone="amber">Sans photo</Badge>}
          {row.status === "approved" && <Link href={`/enseignants/${row.slug}`} className="text-sm font-bold text-brand-700 hover:underline">Voir la page publique</Link>}
        </div>
        {t.headline && <p className="mt-4 font-bold">{t.headline}</p>}
        <p className="mt-2 whitespace-pre-line">{t.bio || "Pas encore de présentation."}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Fact label="Matières">{describe(t.subjects).map((s) => (s.details ? `${s.label} (${s.details})` : s.label)).join(", ") || "—"}</Fact>
          <Fact label="Langues">{t.languages.join(", ") || "—"}</Fact>
          <Fact label="Enseigne à">{[t.accepts.includes("homme") && "hommes", t.accepts.includes("femme") && "femmes", t.accepts.includes("garcon") && "garçons", t.accepts.includes("fille") && "filles"].filter(Boolean).join(", ") || "—"}</Fact>
          <Fact label="Lieu de vie">{[row.country, TIMEZONES.find((z) => z.value === row.timezone)?.label].filter(Boolean).join(" · ") || "—"}</Fact>
          <Fact label="Téléphone (jamais public)">{row.phone || "—"}</Fact>
          <Fact label="Disponible pour un cours SOS">{row.available_now ? "Oui" : "Non"}</Fact>
        </div>
        {row.admin_note && <p className="mt-3 rounded-2xl bg-rose-50 p-4 text-sm text-rose-800">Motif envoyé : {row.admin_note}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          {row.user_id && <Link href={`/admin/personnes/${row.user_id}/enseignant`} className={`${smallBtn} bg-ink text-white`}>Modifier son profil et ses horaires</Link>}
          {row.user_id && <form action={setTeacherSos.bind(null, row.user_id, !row.available_now)}><button className={`${smallBtn} border border-line hover:border-ink`}>{row.available_now ? "Retirer des cours SOS" : "Mettre dans les cours SOS"}</button></form>}
        </div>
        <div className="mt-5 border-t border-line pt-5">
          {row.status === "draft" ? <p className="text-sm text-muted">Le profil n&apos;est pas terminé : il ne peut pas encore être mis en ligne.</p> : <TeacherReview profileId={row.id} status={row.status} />}
        </div>
      </Panel>
      <Panel title="Avis des élèves" text="Seulement pour l'équipe : ni l'enseignant ni le public ne les voient.">
        {reviews.length ? <ul className="space-y-3">{reviews.map((r) => <li key={r.lesson_id} className="rounded-2xl bg-surface p-4"><b>{r.stars}/5</b> {r.comment} <Link href={`/cours/${r.lesson_id}`} className="text-sm font-semibold text-brand-700 hover:underline">Voir le cours</Link></li>)}</ul> : <Empty>Aucun avis.</Empty>}
      </Panel>
    </>
  );
}

async function LessonsTab({ p, teacher, now }: { p: P; teacher: TeacherRow | undefined; now: number }) {
  const student = p.role === "eleve";
  const [where, key] = teacher ? ["l.teacher_profile_id = ?", teacher.id] : ["l.student_id = ?", p.id];
  const [next, past, kids, teachers] = await Promise.all([
    lessonsWhere(`${where} AND l.status = 'booked' AND l.starts_at + INTERVAL l.duration_min MINUTE > UTC_TIMESTAMP()`, [key], "l.starts_at"),
    lessonsWhere(`${where} AND (l.status = 'cancelled' OR l.starts_at + INTERVAL l.duration_min MINUTE <= UTC_TIMESTAMP())`, [key], "l.starts_at DESC", 100),
    student ? childrenOf(p.id) : [],
    student ? query<TeacherRow>("SELECT * FROM teacher_profiles WHERE status = 'approved' AND user_id IS NOT NULL AND is_test = ? ORDER BY display_name", [p.is_test]) : [],
  ]);
  const show = teacher ? "student" : "teacher";
  return (
    <>
      <Panel title="Cours à venir"><LessonList lessons={next} now={now} empty="Aucun cours à venir." show={show} /></Panel>
      {student && (
        <Panel title="Réserver un cours pour cette personne" text="L'élève et l'enseignant reçoivent un e-mail.">
          <BookForm userId={p.id} tz={p.timezone} childrenList={kids.map((c) => ({ id: c.id, name: c.first_name, gender: c.gender }))} teachers={teachers.map((r) => {
            const t = toTeacher(r);
            return { slug: r.slug, name: t.name, adult: t.gender === p.gender && t.accepts.includes(p.gender), kids: t.accepts.filter((a) => a === "garcon" || a === "fille") };
          })} />
        </Panel>
      )}
      {kids.length > 0 && <Panel title="Ses enfants"><ul className="grid gap-2 sm:grid-cols-2">{kids.map((c) => <li key={c.id} className="rounded-2xl bg-surface p-4"><b>{c.first_name}</b> · {c.gender === "garcon" ? "garçon" : "fille"} · {c.age} ans{c.level ? ` · ${c.level}` : ""}</li>)}</ul></Panel>}
      <Panel title="Cours passés et annulés"><LessonList lessons={past} now={now} empty="Aucun cours passé." show={show} /></Panel>
    </>
  );
}

const when = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
async function LogTab({ id }: { id: string }) {
  const log = await personLog(id);
  return (
    <Panel title="Ce que l'équipe a fait" text="Heure de Paris.">
      {log.length ? <ul className="divide-y divide-line">{log.map((l) => <li key={l.id} className="py-3"><p className="font-semibold">{l.text}</p><p className="text-sm text-muted">{when.format(new Date(l.created_at))}{l.admin ? ` · ${l.admin}` : ""}</p></li>)}</ul> : <Empty>Rien pour le moment.</Empty>}
    </Panel>
  );
}
