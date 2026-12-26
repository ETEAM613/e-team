import { asForm, body, json, options, str, tooMany, withVisitor } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { impactFigures } from "@/lib/server/figures";
import { listFunds } from "@/lib/server/funds";
import { donationCheckoutUrl, donationSheet, payFromApp } from "@/lib/server/payments";
import { donorFile } from "@/lib/server/receipts";
import { openDonation, usualCurrency } from "@/lib/server/sponsoring";
import { DEDICATIONS } from "@/lib/dedication";
import { DONOR_TYPES, LEGAL_FORMS } from "@/lib/cerfa";
import { CURRENCIES, DONATION_HOURS, formatHours, HOUR_RATE, money } from "@/lib/engagement";

export const OPTIONS = options;

/** Cagnottes et choix du formulaire de don (avec ou sans compte). */
export const GET = withVisitor(async (user) => {
  const [funds, figures, tax] = await Promise.all([listFunds(), impactFigures(), user ? donorFile(user).then((f) => f.tax) : null]);
  return json({
    // `progress` : gardé vide pour les anciennes versions de l'application
    funds: funds.map((f) => ({ id: f.id, title: f.title, description: f.description, progress: null })),
    dedications: DEDICATIONS,
    figures,
    currency: usualCurrency(user?.timezone),
    currencies: CURRENCIES.map((c) => ({
      ...c,
      hourRate: HOUR_RATE[c.value],
      half: money(HOUR_RATE[c.value] / 2, c.value),
      presets: DONATION_HOURS.map((h) => ({ value: h * HOUR_RATE[c.value], label: money(h * HOUR_RATE[c.value], c.value), hours: formatHours(h * 60) })),
    })),
    name: user ? `${user.firstName} ${user.lastName}` : "",
    email: user?.email ?? "",
    tax,
    donorTypes: DONOR_TYPES.map(([value, label]) => ({ value, label })),
    legalForms: LEGAL_FORMS,
  });
});

export const POST = withVisitor(async (user, request) => {
  const b = await body(request);
  // Évite qu'un robot essaie des cartes volées en rafale
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const keys = [user?.id ?? ip, str(b.email).trim().toLowerCase()].filter(Boolean);
  if (keys.some((k) => tooMany(`don:${k}`, 10))) return json({ error: "Beaucoup d'essais viennent d'être faits. Nouvel essai possible dans 15 minutes." }, 429);
  const r = await openDonation(asForm(b), user?.id ?? null, (d) => payFromApp(b.native === true, () => donationSheet(d), () => donationCheckoutUrl(d, "app")));
  return "code" in r ? json({ error: failText(r), field: r.field }, 400) : json(r.pay);
});
