import { body, json, options, withUser } from "@/lib/server/app-api";
import { pauseBinome } from "@/lib/server/binome";

export const OPTIONS = options;

/** { on: true } met ma demande en pause, { on: false } la remet en ligne. */
export const POST = withUser(async (user, request) => {
  await pauseBinome(user.id, (await body(request)).on === true);
  return json({ ok: true });
});
