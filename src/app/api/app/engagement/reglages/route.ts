import { body, json, options, str, STUDENTS_ONLY, withUser } from "@/lib/server/app-api";
import { saveCurrency, saveCycle } from "@/lib/server/sponsoring";

export const OPTIONS = options;

/** Rythme et monnaie de prélèvement du parrain. */
export const POST = withUser(async (user, request) => {
  if (user.role !== "eleve") return json({ error: STUDENTS_ONLY }, 403);
  const b = await body(request);
  await saveCycle(user.id, str(b.cycle));
  await saveCurrency(user.id, str(b.currency));
  return json({ ok: true });
});
