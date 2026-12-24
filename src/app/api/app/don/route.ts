import { asForm, body, json, options, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { listFunds } from "@/lib/server/funds";
import { getTaxInfo } from "@/lib/server/receipts";
import { openDonation, usualCurrency } from "@/lib/server/sponsoring";
import { DONOR_TYPES, LEGAL_FORMS } from "@/lib/cerfa";
import { CURRENCIES, DONATION_HOURS, eur, formatHours, HOUR_RATE, money } from "@/lib/engagement";

export const OPTIONS = options;

/** Cagnottes et choix du formulaire de don. */
export const GET = withUser(async (user) => {
  const [funds, tax] = await Promise.all([listFunds(), getTaxInfo(user.email)]);
  return json({
    funds: funds.map((f) => ({
      id: f.id,
      title: f.title,
      description: f.description,
      progress: f.goal > 0 ? { percent: Math.min(100, Math.round((f.raised / f.goal) * 100)), raised: eur(f.raised), goal: eur(f.goal) } : null,
    })),
    currency: usualCurrency(user.timezone),
    currencies: CURRENCIES.map((c) => ({
      ...c,
      hourRate: HOUR_RATE[c.value],
      half: money(HOUR_RATE[c.value] / 2, c.value),
      presets: DONATION_HOURS.map((h) => ({ value: h * HOUR_RATE[c.value], label: money(h * HOUR_RATE[c.value], c.value), hours: formatHours(h * 60) })),
    })),
    name: `${user.firstName} ${user.lastName}`,
    email: user.email,
    tax,
    donorTypes: DONOR_TYPES.map(([value, label]) => ({ value, label })),
    legalForms: LEGAL_FORMS,
  });
});

export const POST = withUser(async (user, request) => {
  const r = await openDonation(asForm(await body(request)), user.id, "app");
  return "code" in r ? json({ error: failText(r), field: r.field }, 400) : json(r);
});
