import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import JsonLd from "@/components/JsonLd";
import PageHero from "@/components/PageHero";
import { breadcrumb } from "@/lib/site";
import { TOPICS, type Topic } from "@/lib/topics";

export const metadata: Metadata = {
  title: "Toutes les matières : Guemara, Halakha, Paracha…",
  description: "Choisissez votre matière et étudiez en direct avec un Rav ou une enseignante : Guemara, Michna, Halakha, Paracha, Moussar, lecture de l'hébreu, Bar-Mitsva.",
};

export default function TopicsPage() {
  return (
    <>
      <JsonLd data={breadcrumb(["Matières", "/etudier"])} />
      <PageHero eyebrow="Matières" title="Que voulez-vous étudier ?" />
      <Tiles topics={TOPICS.filter((t) => !t.need)} />
      <h2 className="container-page pt-14 text-3xl font-extrabold">Vous vous reconnaissez ?</h2>
      <Tiles topics={TOPICS.filter((t) => t.need)} />
    </>
  );
}

function Tiles({ topics }: { topics: Topic[] }) {
  return (
    <div className="container-page grid gap-4 pt-8 sm:grid-cols-2 lg:grid-cols-3">
      {topics.map((t) => (
        <Link key={t.slug} href={`/etudier/${t.slug}`} className={`group flex min-h-40 flex-col justify-between rounded-[2rem] bg-gradient-to-br p-6 text-white shadow-lg shadow-ink/10 transition duration-300 hover:-translate-y-1 ${t.colors}`}>
          <ArrowUpRight className="h-6 w-6 self-end transition duration-300 group-hover:rotate-45" aria-hidden />
          <div>
            <h3 className="text-2xl font-extrabold">{t.label}</h3>
            <p className="mt-1 text-white/90">{t.short}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
