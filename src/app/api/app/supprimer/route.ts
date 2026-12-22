import { body, json, options, SLOW_DOWN, str, tooMany, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { deleteOwnAccount } from "@/lib/server/my-account";

export const OPTIONS = options;

/** Suppression du compte depuis l'application (exigée par Apple et Google), confirmée par le mot de passe. */
export const POST = withUser(async (user, request) => {
  if (tooMany(`supprimer:${user.id}`, 5)) return json({ error: SLOW_DOWN }, 429);
  const r = await deleteOwnAccount(user, str((await body(request)).password));
  return "code" in r ? json({ error: failText(r), field: r.code === "password" ? "password" : undefined }, 400) : json({ ok: true });
});
