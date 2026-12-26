import { afterLogin, authenticate } from "@/lib/server/accounts";
import { body, json, open, options, sessionReply } from "@/lib/server/app-api";

export const OPTIONS = options;

export const POST = open(async (request) => {
  const b = await body(request);
  const email = String(b.email ?? "").trim().toLowerCase().slice(0, 190);
  const res = await authenticate(email, String(b.password ?? ""));
  if ("error" in res) return json(res, 400);
  const reply = await sessionReply(res.userId);
  await afterLogin(res.userId, res.email);
  return reply;
});
