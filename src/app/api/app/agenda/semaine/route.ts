import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { saveWeek } from "@/lib/server/agenda";

export const OPTIONS = options;

export const POST = withUser(async (user, request) => {
  const { slots } = await body(request);
  // Sans liste, on n'efface surtout pas la semaine
  if (!Array.isArray(slots)) return json({ error: failText({ code: "unreadable", error: "" }) }, 400);
  const r = await saveWeek(user, slots.map(str));
  return "code" in r ? json({ error: failText(r) }, 400) : json(r);
});
