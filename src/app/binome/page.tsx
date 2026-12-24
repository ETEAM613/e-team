import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, PenLine, ShieldCheck, Users } from "lucide-react";
import PageHero from "@/components/PageHero";
import { btn } from "@/components/ui";
import { getCurrentUser } from "@/lib/server/auth";
import { binomeSubjects, listBinomes, myBinome } from "@/lib/server/binome";
import BinomeBoard from "./BinomeBoard";

export const metadata: Metadata = {
  title: "Trouver une havrouta, un binôme d'étude de Torah",
  description: "Trouvez un partenaire d'étude (havruta) de votre niveau, aux horaires qui vous conviennent. Gratuit.",
};

const STEPS = [
  { icon: PenLine, t: "Publiez votre demande", d: "Matière, niveau, moments, et ce que vous cherchez." },
  { icon: MessageCircle, t: "Écrivez-vous", d: "Dans la messagerie d'e-team. Votre numéro et votre e-mail ne sont jamais affichés." },
  { icon: ShieldCheck, t: "Étudiez entre vous", d: "Les hommes avec les hommes, les femmes avec les femmes. Chacun peut bloquer ou signaler." },
];

export default async function BinomePage() {
  const user = await getCurrentUser();
  const [list, mine] = user ? await Promise.all([listBinomes(user), myBinome(user.id)]) : [[], null];
  return (
    <>
      <PageHero
        eyebrow="Binôme · gratuit entre pairs"
        title="Trouvez votre partenaire d'étude"
        text="Étudiez en havruta avec une personne de votre niveau, aux horaires qui vous conviennent. Gratuit, avec un compte e-team."
        gradient="from-emerald-400 via-emerald-500 to-teal-600"
        icon={<Users className="h-8 w-8" />}
      />
      <div className="container-page py-10">
        {user ? (
          <BinomeBoard list={list} mine={mine} subjects={binomeSubjects(user.gender)} firstName={user.firstName} />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              {STEPS.map(({ icon: Icon, t, d }) => (
                <div key={t} className="rounded-[2rem] border border-line bg-white p-6">
                  <Icon className="h-7 w-7 text-emerald-600" />
                  <h2 className="mt-3 text-lg font-extrabold">{t}</h2>
                  <p className="mt-1 text-muted">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-[2rem] bg-emerald-50 p-8 text-center">
              <p className="font-semibold">Les demandes sont visibles seulement avec un compte, pour protéger chacun.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link href="/inscription" className={btn.primary}>Créer mon compte</Link>
                <Link href="/connexion?suite=/binome" className={btn.outline}>J&apos;ai déjà un compte</Link>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
