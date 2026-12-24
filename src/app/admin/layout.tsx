import type { Metadata } from "next";
import type { ReactNode } from "react";
import { adminTodo } from "@/lib/server/admin";
import { requireAdmin } from "@/lib/server/auth";
import AdminNav from "./AdminNav";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };

/** Menu commun à tout l'espace administrateur. Chaque page vérifie aussi le compte elle-même. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  const todo = await adminTodo();
  return (
    <div className="container-page grid grid-cols-1 gap-6 py-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:py-10">
      {/* Le bouton WhatsApp des visiteurs cacherait les réglages */}
      <style>{"[data-whatsapp-button]{display:none!important}"}</style>
      <AdminNav todo={todo} />
      <div className="min-w-0 pb-16">{children}</div>
    </div>
  );
}
