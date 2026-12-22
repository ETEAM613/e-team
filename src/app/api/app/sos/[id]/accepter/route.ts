import { json, options, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { acceptSos } from "@/lib/server/sos";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, _request, { id }) => {
  const r = await acceptSos(user, id);
  return "code" in r ? json({ error: failText(r), code: r.code }, 400) : json(r);
});
