import { body, json, options, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { saveDays } from "@/lib/server/agenda";

export const OPTIONS = options;

export const POST = withUser(async (user, request) => {
  const r = await saveDays(user, (await body(request)).days);
  return "code" in r ? json({ error: failText(r) }, 400) : json(r);
});
