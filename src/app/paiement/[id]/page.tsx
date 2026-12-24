import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth";
import { embeddedCheckout } from "@/lib/server/payments";
import { btn } from "@/components/ui";
import CheckoutForm from "./CheckoutForm";

export const metadata: Metadata = { title: "Paiement sécurisé", robots: { index: false } };

const TITLES: Record<string, string> = { don: "Votre don", carte: "Votre carte bancaire", parrainage: "Votre don de parrainage" };

// Le formulaire de carte de Stripe, affiché dans le site : le numéro va directement chez Stripe, jamais chez e-team.
export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const pay = await embeddedCheckout(id, user?.id ?? null);
  if (pay?.done) redirect(pay.done);
  if (!pay?.secret) {
    return (
      <div className="container-page max-w-xl py-16 text-center">
        <h1 className="text-3xl font-extrabold">Ce paiement n&apos;est plus ouvert</h1>
        <p className="mt-3 text-muted">Rien n&apos;a été débité. Vous pouvez recommencer.</p>
        <Link href={pay?.page ?? "/don"} className={`${btn.primary} mt-6`}>Recommencer</Link>
      </div>
    );
  }
  return (
    <div data-clarity-mask="true" className="container-page max-w-5xl py-8 sm:py-12">
      <Link href={pay.page} className="inline-flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ChevronLeft className="h-4 w-4" /> Retour
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl">{TITLES[pay.purpose ?? ""] ?? "Paiement"}</h1>
      <p className="mt-2 flex items-center gap-2 text-muted">
        <ShieldCheck className="h-5 w-5 shrink-0" /> Formulaire sécurisé de Stripe : e-team ne voit jamais votre numéro de carte.
      </p>
      <CheckoutForm publicKey={pay.key} secret={pay.secret} />
    </div>
  );
}
