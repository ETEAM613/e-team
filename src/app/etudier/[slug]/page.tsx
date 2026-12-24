import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import PageHero from "@/components/PageHero";
import TeacherCard from "@/components/TeacherCard";
import { btn } from "@/components/ui";
import { getCurrentUser } from "@/lib/server/auth";
import { listKidsTeachers, listTeachers } from "@/lib/server/teachers";
import { breadcrumb } from "@/lib/site";
import { subjectIds } from "@/lib/subjects";
import { topicFor } from "@/lib/topics";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = topicFor((await params).slug);
  return t ? { title: t.title, description: t.text } : {};
}

export default async function TopicPage({ params }: Props) {
  const topic = topicFor((await params).slug);
  if (!topic) notFound();
  const user = await getCurrentUser();
  // Même tri que partout : un compte ne voit que les enseignants qui lui correspondent.
  const all = topic.kids ? await listKidsTeachers() : await listTeachers(user?.gender ?? null);
  const some = topic.by ? all.filter((t) => t.gender === topic.by) : all;
  const teachers = topic.subjects.length ? some.filter((t) => subjectIds(t.subjects).some((s) => topic.subjects.includes(s) || topic.subjects.includes(s.replace(/^f-/, "")))) : some;
  // Aucune enseignante pour enfants inscrite pour le moment : on propose d'écrire à l'équipe, pas une liste de Rabbanim
  const ask = topic.by === "femme" && teachers.length === 0;

  return (
    <>
      <JsonLd data={breadcrumb(["Matières", "/etudier"], [topic.label, `/etudier/${topic.slug}`])} />
      <PageHero eyebrow="Étudier avec e-team" title={topic.h1} text={topic.text} gradient={topic.colors}>
        <div className="flex flex-wrap gap-3">
          <Link href={ask ? "/contact" : topic.kids ? "/enfants" : "/enseignants"} className={btn.light}>{ask ? "Demander une enseignante" : topic.by === "femme" ? "Choisir une enseignante" : "Choisir un enseignant"}</Link>
          {!topic.kids && <Link href="/sos" className={btn.ghostLight}>Un cours maintenant</Link>}
        </div>
      </PageHero>
      <section className="container-page grid gap-4 pt-8 sm:grid-cols-3">
        {topic.points.map((p) => (
          <div key={p.t} className="rounded-3xl border border-line bg-white p-6">
            <h2 className="text-xl font-extrabold">{p.t}</h2>
            <p className="mt-2 text-muted">{p.d}</p>
          </div>
        ))}
      </section>
      {teachers.length > 0 && (
        <section className="container-page pt-14">
          <h2 className="text-3xl font-extrabold">Vos enseignants</h2>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">{teachers.map((t) => <TeacherCard key={t.id} teacher={t} />)}</div>
        </section>
      )}
    </>
  );
}
