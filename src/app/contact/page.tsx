import type { Metadata } from "next";
import { Mail, MessageCircle } from "lucide-react";
import PageHero from "@/components/PageHero";
import { getCurrentUser } from "@/lib/server/auth";
import { whatsappLink } from "@/lib/site";
import ContactForm from "./ContactForm";

export const metadata: Metadata = { title: "Contact", description: "Une question sur la plateforme, un conseil pour choisir votre enseignant, une demande de parrainage ? Nous vous répondons rapidement." };

export default async function ContactPage() {
  const user = await getCurrentUser();
  const wa = whatsappLink();
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Parlons-en"
        text="Une question sur la plateforme, un conseil pour choisir votre enseignant, une demande de parrainage ? Nous vous répondons rapidement."
        icon={<Mail className="h-7 w-7" />}
      />
      <div className="container-page max-w-3xl space-y-4 py-12">
        {wa && (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-4 text-lg font-bold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-105"
          >
            <MessageCircle className="h-6 w-6" /> Nous écrire sur WhatsApp
          </a>
        )}
        <ContactForm name={user ? `${user.firstName} ${user.lastName}` : ""} email={user?.email ?? ""} />
      </div>
    </>
  );
}
