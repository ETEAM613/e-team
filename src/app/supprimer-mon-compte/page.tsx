import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/server/auth";
import { btn } from "@/components/ui";
import DeleteForm from "./DeleteForm";

export const metadata: Metadata = { title: "Supprimer mon compte" };

export default async function DeleteAccountPage({ searchParams }: { searchParams: Promise<{ fait?: string }> }) {
  const { fait } = await searchParams;
  const user = await getCurrentUser();

  if (fait && !user)
    return (
      <div className="container-page max-w-xl py-16 text-center">
        <h1 className="text-4xl font-extrabold">Votre compte est supprimé</h1>
        <p className="mt-4 text-muted">Merci d&apos;avoir étudié avec nous. Vous pourrez revenir quand vous voulez.</p>
        <Link href="/" className={`${btn.primary} mt-8`}>Retour à l&apos;accueil</Link>
      </div>
    );

  return (
    <div className="container-page max-w-xl py-12">
      <h1 className="text-4xl font-extrabold">Supprimer mon compte e-team</h1>
      <div className="mt-6 rounded-[2rem] border border-line bg-white p-6 sm:p-8">
        <h2 className="font-extrabold">Ce qui est supprimé</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>Votre nom, votre e-mail, votre photo, votre téléphone et votre profil</li>
          <li>Les profils de vos enfants</li>
          <li>Les messages que vous avez envoyés</li>
          <li>Le suivi de vos visites</li>
        </ul>
        <h2 className="mt-5 font-extrabold">Ce qui s&apos;arrête</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>Vos cours à venir sont annulés, l&apos;autre personne est prévenue</li>
          <li>Votre parrainage et les dons mensuels faits depuis ce compte</li>
        </ul>
        <h2 className="mt-5 font-extrabold">Ce que nous gardons</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          <li>Vos dons et reçus fiscaux : la loi nous oblige à les conserver 10 ans</li>
          <li>L&apos;historique des cours passés, sans votre nom</li>
          <li>Les signalements de sécurité</li>
        </ul>

        <div className="mt-6 border-t border-line pt-6">
          {!user ? (
            <>
              <p className="text-sm">Connectez-vous d&apos;abord, pour que personne d&apos;autre ne puisse supprimer votre compte.</p>
              <Link href="/connexion?suite=/supprimer-mon-compte" className={`${btn.primary} mt-4`}>Me connecter</Link>
              <p className="mt-4 text-sm text-muted">
                Vous n&apos;arrivez plus à vous connecter ? Écrivez-nous à{" "}
                <a href="mailto:contact@e-team.fr" className="font-bold text-brand-600">contact@e-team.fr</a> depuis l&apos;adresse de votre compte.
              </p>
            </>
          ) : user.role === "admin" ? (
            <p className="text-sm font-semibold">Un compte administrateur ne peut pas être supprimé ici.</p>
          ) : (
            <>
              <p className="text-sm">Compte concerné : <b>{user.email}</b></p>
              <DeleteForm />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
