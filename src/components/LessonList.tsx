import Link from "next/link";
import { CalendarDays, Video } from "lucide-react";
import { lessonState, type LessonItem } from "@/lib/server/lessons";
import Avatar from "./Avatar";
import LocalTime from "./LocalTime";
import { nowMs } from "@/lib/server/clock";

/** Liste de cours (vue élève ou enseignant). */
export default function LessonList({ lessons, as, empty }: { lessons: LessonItem[]; as: "student" | "teacher"; empty: React.ReactNode }) {
  const now = nowMs();
  return <List lessons={lessons} as={as} empty={empty} now={now} />;
}

function List({ lessons, as, empty, now }: { lessons: LessonItem[]; as: "student" | "teacher"; empty: React.ReactNode; now: number }) {
  if (lessons.length === 0) return <div className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">{empty}</div>;
  return (
    <ul className="space-y-3">
      {lessons.map((l) => {
        const name = as === "student" ? l.teacherName : l.childName ? `${l.childName} (enfant de ${l.studentName})` : l.studentName;
        const st = lessonState(l, now);
        const soon = st.key === "scheduled" && l.startsAt.getTime() - now < 15 * 60000;
        const needsAction = st.key === "to_confirm" || st.key === "live";
        return (
          <li key={l.id}>
            <Link
              href={`/cours/${l.id}`}
              className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 transition hover:border-brand-300 hover:shadow-md sm:flex-row sm:items-center sm:gap-4"
            >
              {/* Qui et quand : toujours sur une ligne, le texte passe à la ligne sans rien chevaucher */}
              <span className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={name} gradient={as === "student" ? l.teacherGradient : "from-slate-400 to-slate-600"} size={48} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-extrabold leading-tight">{name}</span>
                  <span className="mt-1 block text-sm leading-snug text-muted">
                    <CalendarDays className="mr-1 inline h-4 w-4 align-[-3px]" />
                    <LocalTime iso={l.startsAt.toISOString()} /> <span className="whitespace-nowrap">· {l.durationMin === 30 ? "30 min" : "1 h"}</span>
                    {l.subject ? ` · ${l.subject}` : ""}
                  </span>
                </span>
              </span>
              {/* Étiquettes et bouton : en dessous sur téléphone, à droite sur ordinateur */}
              <span className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
                {l.isTrial && <span className="whitespace-nowrap rounded-full bg-pink-50 px-2.5 py-1 text-xs font-bold text-pink-600">Premier cours</span>}
                <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${st.tone}`}>{st.label}</span>
                <span
                  className={`ml-auto inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold sm:ml-0 ${soon || needsAction ? "bg-brand-500 text-white" : "bg-surface text-ink"}`}
                >
                  <Video className="h-4 w-4" /> {soon ? "Rejoindre" : needsAction ? "Confirmer" : "Détails"}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
