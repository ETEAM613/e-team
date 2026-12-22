import { body, json, options, withUser } from "@/lib/server/app-api";
import { bookingText } from "@/lib/server/app-texts";
import { book } from "@/lib/server/booking";

export const OPTIONS = options;

export const POST = withUser(async (user, request) => {
  const b = await body(request);
  const text = (k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
  const r = await book(user, { slug: text("teacher"), start: text("start"), duration: Number(b.duration), subject: text("subject"), childId: text("child"), tz: text("tz") });
  return "id" in r ? json({ id: r.id }) : json({ error: bookingText(r.code), code: r.code }, 400);
});
