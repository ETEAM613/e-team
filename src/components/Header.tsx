"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Heart, Menu, MessageCircle, UserRound, X } from "lucide-react";
import Logo from "./Logo";
import { useUnread } from "./useUnread";
import { logout } from "@/app/actions/auth";
import type { Gender } from "@/lib/data";

export type HeaderUser = { firstName: string; gender: Gender; role: string; unread: number; sos: number } | null;
import { btn } from "./ui";

type NavItem = { href: string; label: string; badge?: "live" | "sos"; womenOnly?: boolean };

const NAV: NavItem[] = [
  { href: "/enseignants", label: "Enseignants" },
  { href: "/cours-en-direct", label: "Cours en direct", badge: "live" },
  { href: "/sos", label: "SOS", badge: "sos" },
  { href: "/binome", label: "Binôme" },
  { href: "/enfants", label: "Enfants" },
  { href: "/femmes", label: "Femmes", womenOnly: true },
];

export default function Header({ user }: { user: HeaderUser }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const unread = useUnread(!!user, user?.unread ?? 0);
  const gender = user?.gender ?? null;
  // L'espace Femmes n'apparaît pas pour un compte homme
  const items = NAV.filter((i) => !(i.womenOnly && gender === "homme"));

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-white/80 backdrop-blur-xl">
      <div className="container-page flex h-[72px] items-center justify-between gap-4">
        <Logo />

        <nav className="hidden items-center gap-0.5 whitespace-nowrap xl:flex" aria-label="Navigation principale">
          {items.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold transition ${
                  active ? "bg-brand-50 text-brand-700" : "text-ink hover:bg-surface"
                }`}
              >
                {item.badge === "live" && <span className="live-dot" />}
                {item.badge === "sos" && <span className="h-2 w-2 rounded-full bg-rose-500" />}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-1.5 whitespace-nowrap xl:flex">
          <Link
            href="/don"
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-3.5 py-2 text-sm font-bold text-white shadow-md shadow-pink-500/20 transition hover:brightness-110"
          >
            <Heart className="h-4 w-4 fill-white" /> Faire un don
          </Link>
          {user ? (
            <>
              {user.sos > 0 && (
                <Link href="/espace-enseignant#sos" className="animate-pulse rounded-full bg-rose-500 px-3 py-1.5 text-xs font-extrabold text-white">
                  🚨 {user.sos} SOS
                </Link>
              )}
              <Link href="/messages" className="relative grid h-9 w-9 place-items-center rounded-full hover:bg-surface" aria-label="Messagerie">
                <MessageCircle className="h-5 w-5" />
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </Link>
              {user.role === "admin" && (
                <Link href="/admin" className="rounded-full px-3 py-2 text-sm font-bold text-ink hover:bg-surface">Admin</Link>
              )}
              <Link
                href={user.role === "enseignant" ? "/espace-enseignant" : "/mon-compte"}
                className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-2 text-sm font-bold text-brand-700 hover:bg-brand-100"
              >
                <UserRound className="h-4 w-4" /> Mon espace
              </Link>
              <form action={logout}>
                <button className="rounded-full px-3 py-2 text-sm font-semibold text-muted hover:bg-surface">Déconnexion</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/connexion" className="rounded-full px-3.5 py-2 text-sm font-semibold text-ink hover:bg-surface">
                Connexion
              </Link>
              <Link href="/inscription" className={`${btn.dark} !px-4 !py-2 text-sm`}>
                S&apos;inscrire
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 xl:hidden">
          {user && user.sos > 0 && (
            <Link href="/espace-enseignant#sos" className="animate-pulse rounded-full bg-rose-500 px-2.5 py-1.5 text-xs font-extrabold text-white">
              🚨 {user.sos}
            </Link>
          )}
          {user && (
            <Link href="/messages" className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-surface" aria-label="Messagerie">
              <MessageCircle className="h-5 w-5" />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white">
                  {unread}
                </span>
              )}
            </Link>
          )}
          {/* « Ma petite tête » : l'accès direct à son compte */}
          <Link
            href={!user ? "/connexion" : user.role === "enseignant" ? "/espace-enseignant" : "/mon-compte"}
            onClick={() => setOpen(false)}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100"
            aria-label={user ? "Mon espace" : "Connexion"}
          >
            <UserRound className="h-5 w-5" />
          </Link>
          <Link
            href="/don"
            className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-pink-500 to-rose-500 px-3 py-2 text-sm font-bold text-white"
          >
            <Heart className="h-4 w-4 fill-white" /> <span className="hidden sm:inline">Faire un don</span>
          </Link>
          <button
            type="button"
            className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-line bg-white xl:hidden">
          <nav className="container-page flex flex-col py-3" aria-label="Navigation mobile">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-2xl px-3 py-3 font-semibold text-ink hover:bg-surface"
              >
                {item.badge === "live" && <span className="live-dot" />}
                {item.badge === "sos" && <span className="h-2 w-2 rounded-full bg-rose-500" />}
                {item.label}
              </Link>
            ))}
            {user ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  href={user.role === "enseignant" ? "/espace-enseignant" : "/mon-compte"}
                  onClick={() => setOpen(false)}
                  className={`${btn.dark} col-span-2`}
                >
                  <UserRound className="h-4 w-4" /> {user.role === "enseignant" ? "Mon espace enseignant" : "Mon espace élève"}
                </Link>
                {user.role === "admin" && (
                  <Link href="/admin" onClick={() => setOpen(false)} className={`${btn.outline} col-span-2`}>
                    Administration
                  </Link>
                )}
                <form action={logout}>
                  <button className={`${btn.outline} w-full`}>Déconnexion</button>
                </form>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href="/connexion" onClick={() => setOpen(false)} className={btn.outline}>
                  Connexion
                </Link>
                <Link href="/inscription" onClick={() => setOpen(false)} className={btn.dark}>
                  S&apos;inscrire
                </Link>
                <Link href="/devenir-enseignant" onClick={() => setOpen(false)} className="col-span-2 py-2 text-center text-sm font-bold text-brand-600">
                  Vous enseignez la Torah ? Devenir enseignant →
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
