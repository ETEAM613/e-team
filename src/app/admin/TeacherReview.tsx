import { Check, X } from "lucide-react";
import { setTeacherStatus } from "@/app/actions/account";
import { input } from "@/components/ui";
import { smallBtn } from "./ui";

/** Valider ou refuser le profil d'un enseignant (il est prévenu par e-mail). */
export default function TeacherReview({ profileId, status }: { profileId: string; status: string }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      {status !== "approved" && (
        <form action={setTeacherStatus.bind(null, profileId, "approved")}>
          <button className={`${smallBtn} bg-emerald-600 text-white hover:bg-emerald-700`}><Check className="h-4 w-4" /> Valider et mettre en ligne</button>
        </form>
      )}
      {status !== "rejected" && (
        <form action={setTeacherStatus.bind(null, profileId, "rejected")} className="flex flex-1 flex-wrap items-center gap-2">
          <input name="note" maxLength={500} aria-label="Motif" placeholder="Motif (envoyé à l'enseignant)" className={`${input} !w-auto min-w-56 flex-1 !py-2 text-sm`} />
          <button className={`${smallBtn} bg-rose-50 text-rose-700 hover:bg-rose-100`}><X className="h-4 w-4" /> {status === "approved" ? "Retirer du site" : "Refuser"}</button>
        </form>
      )}
    </div>
  );
}
