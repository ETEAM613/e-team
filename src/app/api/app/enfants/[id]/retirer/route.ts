import { json, options, withUser } from "@/lib/server/app-api";
import { removeChildFrom } from "@/lib/server/my-account";

export const OPTIONS = options;

export const POST = withUser<{ id: string }>(async (user, _request, { id }) => {
  await removeChildFrom(user, id);
  return json({ ok: true });
});
