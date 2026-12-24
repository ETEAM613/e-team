"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/server/auth";
import { sendChat } from "@/lib/server/chat";
import type { FormState } from "./auth";

export async function sendMessage(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser("/messages");
  const text = (k: string) => String(formData.get(k) ?? "");
  const r = await sendChat(user, { conversationId: text("conversationId"), teacher: text("teacher"), binome: text("binome"), body: text("body") });
  if ("code" in r) return { error: r.error };
  if (!text("conversationId")) redirect(`/messages?c=${r.id}`);
  return { ok: "sent" };
}
