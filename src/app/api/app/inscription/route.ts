import { createAccount, welcome } from "@/lib/server/accounts";
import { body, json, open, options, sessionReply } from "@/lib/server/app-api";

export const OPTIONS = options;

export const POST = open(async (request) => {
  const b = await body(request);
  const res = await createAccount({ ...b, terms: b.terms === true ? "on" : undefined, video: b.video === true ? "on" : undefined });
  if ("error" in res) return json(res, 400);
  const reply = await sessionReply(res.userId);
  await welcome(res.userId, res.teacher);
  return reply;
});
