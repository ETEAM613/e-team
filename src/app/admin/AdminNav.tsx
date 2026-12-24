"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BadgeCheck, BarChart3, CalendarDays, ChevronDown, CreditCard, Eye, FileText, Flag, Hash, HeartHandshake, House, Mail, MessageCircle, PiggyBank, Radio, Smartphone, Star, Users, Video, type LucideIcon } from "lucide-react";

type Todo = { waiting: number; teachers: number; lives: number; contacts: number; chats: number; reports: number; failed: number };
type Item = { href: string; label: string; Icon: LucideIcon; badge?: keyof Todo };

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Au quotidien",
    items: [
      { href: "/admin", label: "Accueil", Icon: House },
      { href: "/admin/personnes", label: "Personnes", Icon: Users },
      { href: "/admin/parrainage", label: "Parrainage", Icon: HeartHandshake, badge: "waiting" },
      { href: "/admin/en-ce-moment", label: "Cours en ce moment", Icon: Eye },
      { href: "/admin/cours", label: "Cours", Icon: CalendarDays },
      { href: "/admin/enseignants", label: "Enseignants", Icon: BadgeCheck, badge: "teachers" },
      { href: "/admin/direct", label: "Cours en direct", Icon: Radio, badge: "lives" },
    ],
  },
  {
    title: "Argent",
    items: [
      { href: "/admin/paiements", label: "Paiements et dons", Icon: CreditCard, badge: "failed" },
      { href: "/admin/cagnottes", label: "Cagnottes", Icon: PiggyBank },
      { href: "/admin/chiffres", label: "Chiffres de l'accueil", Icon: Hash },
      { href: "/admin/recus", label: "Reçus fiscaux", Icon: FileText },
    ],
  },
  {
    title: "Échanges",
    items: [
      { href: "/admin/messagerie", label: "Messagerie", Icon: MessageCircle, badge: "chats" },
      { href: "/admin/messages", label: "Page Contact", Icon: Mail, badge: "contacts" },
      { href: "/admin/signalements", label: "Signalements", Icon: Flag, badge: "reports" },
      { href: "/admin/avis", label: "Avis des élèves", Icon: Star },
    ],
  },
  {
    title: "Suivi",
    items: [
      { href: "/admin/statistiques", label: "Statistiques", Icon: BarChart3 },
      { href: "/admin/test-video", label: "Tester la vidéo", Icon: Video },
      { href: "/admin/comptes-test", label: "Comptes Apple, Google", Icon: Smartphone },
    ],
  },
];

export default function AdminNav({ todo }: { todo: Todo }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const here = (href: string) => (href === "/admin" ? path === href : path.startsWith(href));
  const current = GROUPS.flatMap((g) => g.items).find((i) => here(i.href));
  const total = Object.values({ ...todo, confirm: 0 }).reduce((a, b) => a + b, 0);
  return (
    <nav aria-label="Administration" className="lg:sticky lg:top-24 lg:self-start">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-3 rounded-2xl bg-ink px-5 py-4 text-left font-bold text-white lg:hidden">
        <span className="flex-1">{current?.label ?? "Administration"}</span>
        {total > 0 && <span className="rounded-full bg-rose-500 px-2.5 py-0.5 text-sm">{total} à traiter</span>}
        <span className="flex items-center gap-1 text-sm">Menu <ChevronDown className={`h-5 w-5 transition ${open ? "rotate-180" : ""}`} /></span>
      </button>
      <div className={`${open ? "mt-3 rounded-2xl border border-line bg-white p-3" : "hidden"} space-y-5 lg:block`}>
        {GROUPS.map((g) => (
          <div key={g.title}>
            <p className="px-3 text-xs font-bold text-muted">{g.title}</p>
            <ul className="mt-1 grid grid-cols-2 gap-x-2 lg:grid-cols-1">
              {g.items.map(({ href, label, Icon, badge }) => (
                <li key={href}>
                  <Link href={href} onClick={() => setOpen(false)} aria-current={here(href) ? "page" : undefined} className={`flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold ${here(href) ? "bg-ink text-white" : "text-ink hover:bg-white"}`}>
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className="flex-1 leading-tight">{label}</span>
                    {badge && todo[badge] > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">{todo[badge]}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
