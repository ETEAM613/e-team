import Link from "next/link";
import { ArrowRight, CheckCircle2, Radio } from "lucide-react";
import type { Teacher } from "@/lib/data";
import type { LiveItem } from "@/lib/live-item";
import LocalTime from "@/components/LocalTime";
import TeacherCard from "@/components/TeacherCard";
import { btn } from "@/components/ui";

export default function WomenSpace({ teachers, loggedIn, lives }: { teachers: Teacher[]; loggedIn: boolean; lives: LiveItem[] }) {

  return (
    <>
      <div className="grid gap-4 md:grid-cols-3">
        {[
          "Apprentissage entre femmes avec des enseignantes qualifiées",
          "Halakha, histoire juive et vie juive quotidienne",
          "Moments d'étude accessibles même en journée",
        ].map((p) => (
          <div key={p} className="flex gap-3 rounded-[2rem] border border-line bg-white p-6 font-semibold">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-pink-500" /> {p}
          </div>
        ))}
      </div>

      <div className="mt-12 flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-3xl font-extrabold">Cours en direct entre femmes</h2>
        <Link href="/cours-en-direct" className="inline-flex items-center gap-1 font-bold text-pink-600 hover:underline">
          Tout le programme <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {lives.map((s) => (
          <Link key={s.id} href={`/direct/${s.id}`} className="rounded-[1.5rem] bg-gradient-to-br from-pink-50 to-fuchsia-50 p-5 ring-1 ring-pink-100 transition hover:ring-pink-300">
            <p className="flex items-center gap-1.5 text-xs font-bold text-pink-600"><Radio className="h-3.5 w-3.5" /> Gratuit · <LocalTime iso={s.startsAt} /></p>
            <p className="mt-2 font-display text-lg font-extrabold">{s.title}</p>
            <p className="text-sm text-muted">{s.teacherName}</p>
          </Link>
        ))}
        {lives.length === 0 && (
          <p className="rounded-[1.5rem] border border-dashed border-pink-200 bg-white p-5 text-sm text-muted md:col-span-3">Le programme des cours en direct entre femmes arrive bientôt.</p>
        )}
      </div>

      <h2 className="mt-12 text-3xl font-extrabold">Nos enseignantes</h2>
      <div className="mt-5 space-y-4">
        {teachers.map((t) => <TeacherCard key={t.id} teacher={t} />)}
        {teachers.length === 0 && (
          <div className="rounded-[2rem] border border-dashed border-pink-200 bg-white p-8 text-center">
            <p className="font-display text-xl font-extrabold text-ink">Nos premières enseignantes arrivent très bientôt</p>
            <p className="mx-auto mt-2 max-w-lg text-sm text-muted">
              Nous vérifions actuellement les premiers profils d&apos;enseignantes pour garantir la qualité de l&apos;étude. Créez votre compte pour être prévenue dès leur ouverture, ou rejoignez l&apos;équipe si vous enseignez.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {!loggedIn && (
                <Link href="/inscription?genre=femme" className={btn.primary}>Créer mon compte</Link>
              )}
              <Link href="/devenir-enseignant" className={btn.outline}>Devenir enseignante</Link>
            </div>
          </div>
        )}
      </div>

      {!loggedIn && teachers.length > 0 && (
        <div className="mt-12 text-center">
          <Link href="/inscription?genre=femme" className={btn.primary}>Créer mon compte</Link>
        </div>
      )}
    </>
  );
}
