import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { reportBinome } from "@/lib/server/binome";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, request, { id }) => {
  const b = await body(request);
  const r = await reportBinome(user, { id, reason: str(b.reason), details: str(b.details), block: b.block === true });
  return "code" in r ? json({ error: failText(r) }, 400) : json(r);
});
