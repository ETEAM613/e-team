import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { requestToken, sha256 } from "@/lib/server/auth";
import { isPushToken, registerDevice, removeDevice } from "@/lib/server/push";

export const OPTIONS = options;

/** Active ou arrête les notifications sur ce téléphone. */
export const POST = withUser(async (user, request) => {
  const b = await body(request);
  const token = str(b.token);
  if (!isPushToken(token)) return json({ error: "Les notifications ne sont pas disponibles sur ce téléphone." }, 400);
  if (b.on === false) await removeDevice(user.id, token);
  else await registerDevice(user.id, sha256((await requestToken())!), token, str(b.tz));
  return json({ ok: true });
});
