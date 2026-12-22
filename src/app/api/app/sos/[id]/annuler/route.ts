import { json, options, withUser } from "@/lib/server/app-api";
import { dropSos } from "@/lib/server/sos";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, _request, { id }) => {
  await dropSos(user, id);
  return json({ ok: true });
});
