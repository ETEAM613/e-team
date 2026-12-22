import { json, open, options } from "@/lib/server/app-api";
import { destroySession } from "@/lib/server/auth";

export const OPTIONS = options;

export const POST = open(async () => {
  await destroySession();
  return json({ ok: true });
});
