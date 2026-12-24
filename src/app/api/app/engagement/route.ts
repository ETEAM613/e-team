import { json, options, STUDENTS_ONLY, withUser } from "@/lib/server/app-api";
import { blockText } from "@/lib/server/app-texts";
import { nowMs } from "@/lib/server/clock";
import { query } from "@/lib/server/db";
import { engagementOf, monthBounds, studiedMinutes } from "@/lib/server/engagement";
import { failedSponsorDonation } from "@/lib/server/payments";
import { getTaxInfo, receiptsByEmail } from "@/lib/server/receipts";
import { donationsOf, SITUATIONS } from "@/lib/server/sponsoring";
import { DONOR_TYPES, LEGAL_FORMS } from "@/lib/cerfa";
import { BILLING_CYCLES, CURRENCIES, formatHours, HOUR_RATE, money, sponsorAmount, tierOf, TIERS, type BillingCycle, type Currency } from "@/lib/engagement";

export const OPTIONS = options;

/** « Mon engagement » : situation de l'élève, carte, dons, reçus fiscaux, et les choix possibles. */
export const GET = withUser(async (user) => {
  if (user.role !== "eleve") return json({ error: STUDENTS_ONLY }, 403);
  const info = await engagementOf(user);
  const { start, end } = monthBounds(new Date(nowMs()));
  const [minutes, [pay], failed, donations, tax, receipts] = await Promise.all([
    info.engagement === "sponsor" ? studiedMinutes(user.id, start, end) : 0,
    query<{ card_label: string | null; billing_cycle: BillingCycle; currency: Currency }>("SELECT card_label, billing_cycle, currency FROM users WHERE id = ?", [user.id]),
    info.block === "payment_failed" ? failedSponsorDonation(user.id) : null,
    donationsOf(user.id),
    getTaxInfo(user.email),
    receiptsByEmail(user.email),
  ]);
  const cur = pay?.currency ?? "eur";
  const tier = tierOf(info.tier);
  const receiptOf = new Map(receipts.map((r) => [r.donation_id, r]));
  return json({
    engagement: info.engagement,
    firstDone: info.firstDone,
    block: info.block ? { code: info.block, message: blockText(info.block).message } : null,
    sponsor:
      info.engagement === "sponsor" && tier
        ? {
            level: tier.level,
            name: tier.name,
            studied: formatHours(minutes),
            offered: formatHours(minutes * tier.level),
            amount: money(sponsorAmount(minutes, tier.level, cur), cur),
            hourRate: money(HOUR_RATE[cur], cur),
            card: pay?.card_label ?? null,
            failed: failed ? { id: failed.id, amount: money(failed.amount_cents / 100, failed.currency), period: failed.period, error: failed.error } : null,
          }
        : null,
    sponsored: info.engagement === "sponsored" ? { granted: formatHours(info.grantedMin), used: formatHours(info.usedMin), left: formatHours(Math.max(0, info.grantedMin - info.usedMin)) } : null,
    hasCard: !!pay?.card_label,
    cycle: pay?.billing_cycle ?? "month",
    currency: cur,
    donations: donations.map((d) => {
      const r = receiptOf.get(d.id);
      return {
        id: d.id,
        at: d.created_at.toISOString(),
        label: d.kind === "parrainage" ? `Parrainage${d.period ? ` · ${d.period}` : ""}` : d.kind === "don_mensuel" ? "Don mensuel" : "Don",
        amount: money(d.amount_cents / 100, d.currency),
        status: d.status === "paid" ? "paid" : d.status === "failed" ? "failed" : "pending",
        receipt: r ? { number: r.number_label, path: `/recu/${r.token}` } : null,
      };
    }),
    showTax: info.engagement === "sponsor" || donations.some((d) => d.currency === "eur" && d.status === "paid"),
    tax,
    choices: {
      tiers: TIERS.map((t) => ({ level: t.level, name: t.name, desc: t.desc, offered: Object.fromEntries(CURRENCIES.map((c) => [c.value, money(HOUR_RATE[c.value] * t.level, c.value)])) })),
      currencies: CURRENCIES.map((c) => ({ ...c, hour: money(HOUR_RATE[c.value], c.value) })),
      cycles: BILLING_CYCLES,
      situations: SITUATIONS,
      donorTypes: DONOR_TYPES.map(([value, label]) => ({ value, label })),
      legalForms: LEGAL_FORMS,
    },
  });
});
