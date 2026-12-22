import { afterLogin, authenticate } from "@/lib/server/accounts";
import { body, forget, json, open, options, sessionReply, SLOW_DOWN, tooMany } from "@/lib/server/app-api";

export const OPTIONS = options;

export const POST = open(async (request) => {
  const b = await body(request);
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 190);
  const key = `connexion:${email}`;
  if (tooMany(key, 10)) return json({ error: SLOW_DOWN }, 429);
  const res = await authenticate(email, String(b.password ?? ""));
  if ("error" in res) return json(res, 400);
  forget(key);
  const reply = await sessionReply(res.userId);
  await afterLogin(res.userId, res.email);
  return reply;
});
