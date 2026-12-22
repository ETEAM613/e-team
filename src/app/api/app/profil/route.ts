import { body, json, options, str, withUser } from "@/lib/server/app-api";
import { profileOf, saveProfile } from "@/lib/server/my-account";
import { STUDENT_LANGUAGES } from "@/lib/data";
import { TIMEZONES } from "@/lib/time";

export const OPTIONS = options;

export const GET = withUser(async (user) => {
  const { timezone, city, phone, languages } = await profileOf(user.id);
  return json({ timezone, city, phone, languages, choices: { countries: TIMEZONES, languages: STUDENT_LANGUAGES } });
});

export const POST = withUser(async (user, request) => {
  const b = await body(request);
  const languages = Array.isArray(b.languages) ? b.languages.map(str) : [];
  const r = await saveProfile(user, { timezone: str(b.timezone), city: str(b.city), phone: str(b.phone), languages, photo: "" });
  return "code" in r ? json({ error: r.error, field: r.field }, 400) : json({ ok: true });
});
