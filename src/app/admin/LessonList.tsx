import Link from "next/link";
import LocalTime from "@/components/LocalTime";
import { adminCancelLesson, setLessonOffered, setLessonOutcome } from "@/app/actions/admin";
import { lessonState, type LessonItem } from "@/lib/server/lessons";
import ConfirmButton from "./ConfirmButton";
import { Empty } from "./ui";

/** Liste de cours : qui, quand, où ça en est, offert ou non, annuler. */
export default function LessonList({ lessons, now, empty, show = "both" }: { lessons: LessonItem[]; now: number; empty: string; show?: "both" | "teacher" | "student" }) {
  if (!lessons.length) return <Empty>{empty}</Empty>;
  return (
    <ul className="divide-y divide-line">
      {lessons.map((l) => {
        const st = lessonState(l, now);
        const start = l.startsAt.getTime();
        const student = l.childName ? `${l.childName} (enfant de ${l.studentName})` : l.studentName;
        return (
          <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
            <div className="min-w-56 flex-1">
              <Link href={`/cours/${l.id}`} className="font-bold hover:underline"><LocalTime iso={l.startsAt.toISOString()} /></Link>
              <p className="text-sm text-muted">
                {show !== "teacher" && <Link href={`/admin/personnes/${l.studentId}`} className="font-semibold text-brand-700 hover:underline">{student}</Link>}
                {show === "both" && " avec "}
                {show !== "student" && <span className="font-semibold text-ink">{l.teacherName}</span>}
                {show === "teacher" && l.childName ? ` · pour ${l.childName}` : ""} · {l.durationMin === 60 ? "1 h" : `${l.durationMin} min`}{l.subject ? ` · ${l.subject}` : ""}
              </p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${st.tone}`}>{st.label}</span>
            {l.isTrial && <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">1er cours</span>}
            {l.charged && <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-800">Prélevé</span>}
            {l.status === "booked" && !l.isTrial && !l.charged && (
              <form action={setLessonOffered.bind(null, l.id, !l.offered)}>
                <button className={`min-h-9 rounded-full px-3 text-xs font-bold ${l.offered ? "bg-emerald-600 text-white" : "border border-line hover:border-emerald-600"}`}>{l.offered ? "Offert · retirer" : "Offrir ce cours"}</button>
              </form>
            )}
            {st.key === "to_confirm" && !l.charged && (
              <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                <form action={setLessonOutcome.bind(null, l.id, "done")}><button className="min-h-9 rounded-full bg-ink px-3 text-white">Il a eu lieu</button></form>
                <form action={setLessonOutcome.bind(null, l.id, "student_absent")}><button className="min-h-9 rounded-full border border-line px-3 hover:border-ink">Élève absent</button></form>
                <form action={setLessonOutcome.bind(null, l.id, "teacher_absent")}><button className="min-h-9 rounded-full border border-line px-3 hover:border-ink">Enseignant absent</button></form>
              </span>
            )}
            {l.status === "booked" && start > now && (
              <ConfirmButton action={adminCancelLesson.bind(null, l.id)} sure="Annuler ce cours ? Les deux personnes seront prévenues." className="min-h-9 text-sm font-bold text-rose-700 hover:underline">Annuler</ConfirmButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}
