import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/server/auth";
import { stripeEnabled } from "@/lib/server/stripe";
import { sponsorConfirmUrl } from "@/lib/server/payments";
import { btn } from "@/components/ui";

// Lien reçu par e-mail : ouvre la page Stripe pour confirmer le don de parrainage (la banque peut y demander son code).
export default async function ConfirmSponsorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/mon-engagement/confirmer/${encodeURIComponent(id)}`);
  const url = stripeEnabled() ? await sponsorConfirmUrl(user, id).catch(() => null) : null;
  if (url) redirect(url);
  return (
    <div className="container-page max-w-xl py-16 text-center">
      <h1 className="text-3xl font-extrabold">Rien à confirmer</h1>
      <p className="mt-3 text-muted">Ce don est déjà réglé, ou ce lien ne correspond pas à votre compte.</p>
      <Link href="/mon-engagement" className={`${btn.primary} mt-6`}>Mon engagement</Link>
    </div>
  );
}
