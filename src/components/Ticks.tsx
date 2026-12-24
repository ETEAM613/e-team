import { Check, CheckCheck } from "lucide-react";
import type { MessageState } from "@/lib/server/messages";

const LABEL = { sent: "Envoyé", delivered: "Reçu", read: "Vu" };

/** Comme sur WhatsApp : un V gris = envoyé, deux V gris = reçu, deux V bleus = vu. */
export default function Ticks({ state }: { state: MessageState }) {
  const Icon = state === "sent" ? Check : CheckCheck;
  return (
    <span role="img" aria-label={LABEL[state]} title={LABEL[state]} className={`inline-flex shrink-0 ${state === "read" ? "text-[#0a6cff]" : "text-muted"}`}>
      <Icon className="h-4 w-4" strokeWidth={2.5} aria-hidden />
    </span>
  );
}
