import { json, options, withUser } from "@/lib/server/app-api";
import { cancelOwnLive } from "@/lib/server/live-proposals";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, _request, { id }) => {
  await cancelOwnLive(user, id);
  return json({ ok: true });
});
