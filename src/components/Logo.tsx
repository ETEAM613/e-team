import Image from "next/image";
import Link from "next/link";

/** Logo e-team (version longue). Sur fond sombre (pied de page), posé sur une pastille blanche. */
export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`flex w-fit shrink-0 items-center ${light ? "rounded-2xl bg-white px-3 py-2" : ""}`}
      aria-label="e-team, accueil"
    >
      <Image src="/logo-e-team.png" alt="e-team" width={624} height={160} priority={!light} className="h-9 w-auto sm:h-10" />
    </Link>
  );
}
