import { Smartphone } from "lucide-react";
import { PLAY_STORE } from "@/lib/site";

// Lien vers l'application Android, sur fond sombre (haut de l'accueil et bas de page)
export default function PlayStoreButton({ className = "" }: { className?: string }) {
  return (
    <a
      href={PLAY_STORE}
      target="_blank"
      rel="noopener"
      className={`inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-ink transition hover:bg-brand-50 ${className}`}
    >
      <Smartphone className="h-4 w-4 text-brand-500" /> Télécharger sur Google Play
    </a>
  );
}
