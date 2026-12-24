import "server-only";
import { randomUUID } from "node:crypto";
import { execute, query } from "./db";
import { migrate } from "./migrate";
import { adminEmails, notify, siteUrl } from "./mail";
import { afterDonationPaid } from "./receipts";
import { cardLabel, publishableKey, stripe } from "./stripe";
import { asCurrency, formatHours, HOUR_RATE, money, sponsorAmount, tierOf, TO_EUR, type BillingCycle, type Currency } from "@/lib/engagement";
import { pushTeam } from "./push-team";

// Paiements e-team (tout versement est un don à l'association) :
//  1. Le parrain enregistre sa carte une fois (« empreinte bancaire » via Stripe Checkout, rien n'est débité).
//  2. Le serveur prélève automatiquement (après chaque cours, chaque semaine ou chaque mois, au choix du parrain) : heures étudiées × tarif horaire (26 €, 30 $ ou 100 ₪) × niveau, dans la monnaie choisie.
//  3. Dons libres (ponctuels ou mensuels) depuis la page « Cagnottes ».

/** D'où vient la personne : après le paiement, elle revient sur le site ou dans l'application mobile. */
export type Origin = "site" | "app";
const back = (origin: Origin, page: string, param: string) => (origin === "app" ? `${siteUrl()}/retour-application?${param}` : `${siteUrl()}/${page}?${param}`);
const leave = (origin: Origin, page: string) => (origin === "app" ? `${siteUrl()}/retour-application` : `${siteUrl()}/${page}`);

/** Version de l'API fixée pour le formulaire affiché dans le site : « embedded » y est le nom du mode. */
const EMBEDDED_API = "2024-06-20";

/**
 * Ouvre un paiement. Sur le site, le formulaire Stripe s'affiche dans la page /paiement ;
 * s'il manque la clé publique, si Stripe refuse, ou depuis l'application, on ouvre la page de Stripe.
 */
async function openCheckout(origin: Origin, params: Record<string, string | number | boolean>, page: string, param: string): Promise<{ id: string; url: string }> {
  if (origin === "site" && publishableKey()) {
    try {
      const s = await stripe<{ id: string }>("POST", "checkout/sessions", { ...params, ui_mode: "embedded", return_url: back(origin, page, param) }, undefined, EMBEDDED_API);
      return { id: s.id, url: `/paiement/${s.id}` };
    } catch (err) {
      console.error("[e-team] formulaire dans le site, on passe par la page Stripe :", (err as Error).message);
    }
  }
  return stripe<{ id: string; url: string }>("POST", "checkout/sessions", { ...params, success_url: back(origin, page, param), cancel_url: leave(origin, page) });
}

/** Le paiement à afficher dans la page /paiement (null : introuvable, ou carte d'une autre personne). */
export async function embeddedCheckout(sessionId: string, userId: string | null) {
  const key = publishableKey();
  if (!key || !/^cs_(live|test)_\w+$/.test(sessionId)) return null;
  const s = await stripe<{ status: string; client_secret: string | null; metadata: Record<string, string> }>("GET", `checkout/sessions/${sessionId}`, {}, undefined, EMBEDDED_API).catch(() => null);
  if (!s) return null;
  const purpose = s.metadata?.purpose;
  if (purpose !== "don" && (!userId || s.metadata?.user_id !== userId)) return null;
  const page = purpose === "don" ? "/don" : "/mon-engagement";
  const param = purpose === "don" ? "merci" : purpose === "carte" ? "carte" : "confirme";
  return { key, secret: s.status === "open" ? s.client_secret : null, done: s.status === "complete" ? `${page}?${param}=${sessionId}` : null, purpose, page };
}

type Customerish = { id: string; email: string; firstName: string; lastName: string };

/** Client Stripe de l'utilisateur (créé à la première utilisation). */
export async function ensureCustomer(user: Customerish): Promise<string> {
  await migrate();
  const [row] = await query<{ stripe_customer_id: string | null }>("SELECT stripe_customer_id FROM users WHERE id = ?", [user.id]);
  if (row?.stripe_customer_id) return row.stripe_customer_id;
  const c = await stripe<{ id: string }>(
    "POST",
    "customers",
    { email: user.email, name: `${user.firstName} ${user.lastName}`, "metadata[user_id]": user.id },
    `customer-${user.id}`,
  );
  await execute("UPDATE users SET stripe_customer_id = ? WHERE id = ?", [c.id, user.id]);
  return c.id;
}

/** Page Stripe sécurisée pour enregistrer (ou changer) la carte, sans aucun débit. */
export async function cardSetupUrl(user: Customerish, origin: Origin = "site"): Promise<string> {
  const customer = await ensureCustomer(user);
  const [u] = await query<{ currency: Currency }>("SELECT currency FROM users WHERE id = ?", [user.id]);
  const currency = asCurrency(u?.currency);
  const base = {
    mode: "setup",
    customer,
    currency,
    "payment_method_types[0]": "card",
    // La banque fait valider la carte une fois (code / appli bancaire) au moment de l'enregistrement :
    // c'est ce qui permet ensuite de prélever sans redemander de code à chaque fois.
    "payment_method_options[card][request_three_d_secure]": "any",
    "setup_intent_data[description]": "Parrainage e-team : dons prélevés selon les heures étudiées",
    // Accord du parrain (mandat) affiché juste au-dessus du bouton de validation
    "custom_text[submit][message]":
      `En enregistrant cette carte, vous autorisez l'association e-team à prélever vos dons de parrainage selon les heures étudiées (${money(HOUR_RATE[currency], currency)} de l'heure × votre niveau), au rythme que vous avez choisi. Rien n'est débité aujourd'hui. Vous pouvez changer de carte ou arrêter à tout moment depuis « Mon engagement ».`,
    locale: "fr",
    "metadata[user_id]": user.id,
    "metadata[purpose]": "carte",
  };
  const open = async (params: Record<string, string>) => (await openCheckout(origin, params, "mon-engagement", "carte={CHECKOUT_SESSION_ID}")).url;
  try {
    return await open(base);
  } catch (err) {
    // Filet de sécurité : si Stripe refusait les options supplémentaires, on ouvre quand même la page carte
    console.error("[e-team] page carte, nouvel essai sans options :", (err as Error).message);
    const plain: Record<string, string> = { ...base };
    delete plain["payment_method_options[card][request_three_d_secure]"];
    delete plain["custom_text[submit][message]"];
    return open(plain);
  }
}

type SetupSession = {
  id: string;
  mode: string;
  status: string;
  customer: string | null;
  metadata: Record<string, string>;
  setup_intent: { payment_method: { id: string; card?: { brand?: string; last4?: string } } | null } | null;
};

/** Enregistre la carte après le retour de Stripe (appelé par la page de retour ET par le webhook). */
export async function syncCardSession(sessionId: string, expectedUserId?: string) {
  const s = await stripe<SetupSession>("GET", `checkout/sessions/${encodeURIComponent(sessionId)}`, { "expand[0]": "setup_intent.payment_method" });
  const userId = s.metadata?.user_id;
  if (s.mode !== "setup" || s.status !== "complete" || !userId || !s.customer) return false;
  if (expectedUserId && userId !== expectedUserId) return false;
  const pm = s.setup_intent?.payment_method;
  if (!pm) return false;
  await keepCard(userId, s.customer, pm);
  await retryFailed(userId);
  return true;
}

type Card = { id: string; card?: { brand?: string; last4?: string } };

/** Cette carte devient celle des prochains prélèvements. */
async function keepCard(userId: string, customer: string, pm: Card) {
  await stripe("POST", `customers/${customer}`, { "invoice_settings[default_payment_method]": pm.id });
  await execute("UPDATE users SET card_label = ?, stripe_customer_id = ? WHERE id = ?", [cardLabel(pm) ?? "Carte enregistrée", customer, userId]);
}

async function retryFailed(userId: string) {
  // Un prélèvement avait échoué : on le relance avec la nouvelle carte
  if (await hasFailedSponsorCharge(userId)) {
    await releaseFailedCharges(userId);
    await chargeSponsor(userId).catch((err) => console.error("[e-team] relance prélèvement :", err));
  }
}

/* ---------------- Dons libres (page Cagnottes) ---------------- */

export type NewDonation = {
  amountCents: number;
  monthly: boolean;
  fundId: string | null;
  fundTitle: string | null;
  name: string;
  email: string;
  anonymous: boolean;
  userId: string | null;
  currency: Currency;
  noReceipt?: boolean;
  dedication?: string | null;
};

const saveDonation = (id: string, d: NewDonation, stripeId: string | null) =>
  execute(
    "INSERT INTO donations (id, kind, user_id, name, email, fund_id, amount_cents, anonymous, currency, no_receipt, stripe_id, dedication) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, d.monthly ? "don_mensuel" : "don", d.userId, d.name, d.email, d.fundId, d.amountCents, d.anonymous ? 1 : 0, d.currency, d.noReceipt ? 1 : 0, stripeId, d.dedication ?? null],
  );
const donationLabel = (d: NewDonation) => (d.fundTitle ? `Don à e-team · ${d.fundTitle}` : "Don à l'association e-team");

export async function donationCheckoutUrl(d: NewDonation, origin: Origin = "site"): Promise<string> {
  await migrate();
  const id = randomUUID();
  await saveDonation(id, d, null);
  const label = donationLabel(d);
  const s = await openCheckout(origin, {
    mode: d.monthly ? "subscription" : "payment",
    customer_email: d.email,
    locale: "fr",
    // Payé dans la monnaie choisie sur e-team : Stripe ne propose pas d'autre conversion (et ses ~4 % de frais)
    "adaptive_pricing[enabled]": false,
    "line_items[0][quantity]": 1,
    "line_items[0][price_data][currency]": d.currency,
    "line_items[0][price_data][unit_amount]": d.amountCents,
    "line_items[0][price_data][product_data][name]": label,
    ...(d.monthly ? { "line_items[0][price_data][recurring][interval]": "month", "subscription_data[metadata][donation_id]": id } : {}),
    ...(d.monthly ? {} : { "payment_intent_data[metadata][donation_id]": id, submit_type: "donate" }),
    "metadata[donation_id]": id,
    "metadata[purpose]": "don",
  }, "don", "merci={CHECKOUT_SESSION_ID}");
  await execute("UPDATE donations SET stripe_id = ? WHERE id = ?", [s.id, id]);
  return s.url;
}

type PaySession = { id: string; mode: string; status: string; payment_status: string; subscription: string | null; metadata: Record<string, string> };

/** Marque un don payé après le retour de Stripe (page de retour ou webhook). Renvoie le don. */
export async function syncDonationSession(sessionId: string) {
  const s = await stripe<PaySession>("GET", `checkout/sessions/${encodeURIComponent(sessionId)}`);
  const id = s.metadata?.donation_id;
  if (!id) return null;
  if (s.status === "complete" && s.payment_status === "paid") {
    await markPaid(id, s.subscription ?? s.id);
  }
  const [row] = await query<{ amount_cents: number; kind: string; status: string; name: string; currency: Currency }>(
    "SELECT amount_cents, kind, status, name, currency FROM donations WHERE id = ?",
    [id],
  );
  return row ?? null;
}

/** Passe un don à « payé » une seule fois : cagnotte augmentée, remerciement envoyé. */
export async function markPaid(donationId: string, stripeId?: string) {
  const res = await execute(
    "UPDATE donations SET status = 'paid', paid_at = UTC_TIMESTAMP(), error = NULL, stripe_id = COALESCE(?, stripe_id) WHERE id = ? AND status <> 'paid'",
    [stripeId ?? null, donationId],
  );
  if (res.affectedRows !== 1) return;
  const [d] = await query<{ kind: string; name: string; email: string; fund_id: string | null; amount_cents: number; period: string | null; minutes: number | null; tier: number | null; currency: Currency; dedication: string | null }>(
    "SELECT kind, name, email, fund_id, amount_cents, period, minutes, tier, currency, dedication FROM donations WHERE id = ?",
    [donationId],
  );
  if (!d) return;
  const amount = money(d.amount_cents / 100, d.currency);
  // Les cagnottes sont suivies en euros (équivalent approximatif pour les dons en dollars ou en shekels)
  if (d.fund_id) await execute("UPDATE funds SET raised_eur = raised_eur + ? WHERE id = ?", [Math.round((d.amount_cents / 100) * TO_EUR[d.currency]), d.fund_id]);
  const detail =
    d.kind === "parrainage"
      ? `Votre parrainage (${d.period}) : ${formatHours(d.minutes ?? 0)} d'étude × ${tierOf(d.tier)?.name ?? ""} (×${d.tier}).`
      : d.kind === "don_mensuel"
        ? "Votre don mensuel."
        : "Votre don.";
  await notify(
    d.email,
    `Merci pour votre don de ${amount} 🙏`,
    `Bonjour ${d.name},

Nous avons bien reçu votre don de ${amount} à l'association e-team.
${detail}${d.dedication ? `\n\nVotre dédicace :\n« ${d.dedication} »` : ""}

Grâce à vous, d'autres élèves étudient la Torah.${d.currency === "eur" ? " Votre reçu fiscal vous est envoyé dans un e-mail séparé." : ""}

Merci du fond du cœur,
L'équipe e-team`,
  );
  pushTeam(d.kind === "parrainage" ? "Don de parrainage reçu" : d.kind === "don_mensuel" ? "Don mensuel reçu" : "Nouveau don", "/admin/paiements", { body: `${amount} de ${d.name}${d.dedication ? ", avec une dédicace" : ""}` });
  if (d.dedication) await notify(adminEmails(), `Don dédicacé de ${d.name}`, `${d.name} (${d.email}) a donné ${amount}.\n\nDédicace :\n« ${d.dedication} »`);
  if (d.currency === "eur") await afterDonationPaid(donationId).catch((err) => console.error("[e-team] reçu fiscal :", err));
}

/** Paiement d'un mois suivant pour un don mensuel (webhook invoice.paid). */
export async function recordRecurringDonation(subscriptionId: string, invoiceId: string, amountCents: number) {
  const [orig] = await query<{ user_id: string | null; name: string; email: string; fund_id: string | null; anonymous: number; currency: Currency; no_receipt: number }>(
    "SELECT user_id, name, email, fund_id, anonymous, currency, no_receipt FROM donations WHERE stripe_id = ? AND kind = 'don_mensuel' ORDER BY created_at LIMIT 1",
    [subscriptionId],
  );
  if (!orig) return;
  const [exists] = await query<{ id: string }>("SELECT id FROM donations WHERE stripe_id = ?", [invoiceId]);
  if (exists) return;
  const id = randomUUID();
  await execute(
    "INSERT INTO donations (id, kind, user_id, name, email, fund_id, amount_cents, anonymous, stripe_id, currency, no_receipt) VALUES (?, 'don_mensuel', ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [id, orig.user_id, orig.name, orig.email, orig.fund_id, amountCents, orig.anonymous, invoiceId, orig.currency, orig.no_receipt],
  );
  await markPaid(id);
}

/* ---------------- Parrainage : prélèvement selon les heures étudiées ---------------- */


/** Délai avant de compter un cours terminé (le temps que l'enseignant signale une absence). */
const GRACE_MIN = 120;

/** Jusqu'où on prélève maintenant, selon le rythme choisi par le parrain. */
function cutoffFor(cycle: BillingCycle, now = new Date()) {
  const grace = new Date(now.getTime() - GRACE_MIN * 60000);
  if (cycle === "lesson") return grace;
  if (cycle === "week") {
    const sunday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - now.getUTCDay()));
    return sunday < grace ? sunday : grace;
  }
  const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return first < grace ? first : grace;
}

/** Cours terminés, pas encore prélevés, d'un parrain (et de ses enfants), avant une date. */
async function unbilledLessons(userId: string, before: Date) {
  return query<{ id: string; minutes: number; starts_at: Date }>(
    `SELECT l.id, COALESCE(l.teacher_minutes, l.student_minutes, l.duration_min) AS minutes, l.starts_at
       FROM lessons l JOIN users u ON u.id = l.student_id
      WHERE l.student_id = ? AND l.status = 'booked' AND l.is_trial = 0 AND l.offered = 0 AND l.sponsor_donation_id IS NULL
        AND l.created_at >= COALESCE(u.engagement_at, '1970-01-01')
        AND l.starts_at + INTERVAL l.duration_min MINUTE <= ?
        -- Facturé seulement si le cours a vraiment eu lieu : confirmé « fait » par l'enseignant ou l'élève,
        -- ou, sans confirmation, si le cours a bien été lancé (vidéo / appel ouvert). Absence signalée = jamais facturé.
        AND (
          COALESCE(l.teacher_outcome, l.student_outcome) IN ('done', 'early')
          OR (l.teacher_outcome IS NULL AND l.student_outcome IS NULL AND l.started_at IS NOT NULL)
        )
      ORDER BY l.starts_at`,
    [userId, before],
  );
}

const shortDate = (d: Date) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" }).format(d);

export type SponsorLine = {
  userId: string;
  name: string;
  email: string;
  tier: number;
  cycle: BillingCycle;
  card: string | null;
  /** À prélever maintenant (selon le rythme). */
  dueMinutes: number;
  dueAmount: number;
  currency: Currency;
  /** Cours terminés pas encore prélevés (tous). */
  openMinutes: number;
  lastStatus: "paid" | "pending" | "failed" | null;
  lastError: string | null;
};

/** Situation de chaque parrain (administration). */
export async function sponsorLines(userId?: string): Promise<SponsorLine[]> {
  await migrate();
  const users = await query<{ id: string; first_name: string; last_name: string; email: string; sponsor_tier: number | null; card_label: string | null; billing_cycle: BillingCycle; currency: Currency }>(
    "SELECT id, first_name, last_name, email, sponsor_tier, card_label, billing_cycle, currency FROM users WHERE engagement = 'sponsor' AND id = COALESCE(?, id) ORDER BY last_name, first_name",
    [userId ?? null],
  );
  const lines: SponsorLine[] = [];
  for (const u of users) {
    const tier = u.sponsor_tier ?? 1;
    const due = await unbilledLessons(u.id, cutoffFor(u.billing_cycle));
    const open = await unbilledLessons(u.id, new Date());
    const [last] = await query<{ status: SponsorLine["lastStatus"]; error: string | null }>(
      "SELECT status, error FROM donations WHERE kind = 'parrainage' AND user_id = ? ORDER BY created_at DESC LIMIT 1",
      [u.id],
    );
    const dueMinutes = due.reduce((s, l) => s + Number(l.minutes), 0);
    lines.push({
      userId: u.id,
      name: `${u.first_name} ${u.last_name}`,
      email: u.email,
      tier,
      cycle: u.billing_cycle,
      card: u.card_label,
      dueMinutes,
      dueAmount: sponsorAmount(dueMinutes, tier, u.currency),
      currency: u.currency,
      openMinutes: open.reduce((s, l) => s + Number(l.minutes), 0),
      lastStatus: last?.status ?? null,
      lastError: last?.error ?? null,
    });
  }
  return lines;
}

/** Un prélèvement a échoué et attend une nouvelle carte : on ne réessaie pas tout seul. */
export async function hasFailedSponsorCharge(userId: string) {
  const [r] = await query<{ n: number }>(
    "SELECT COUNT(*) AS n FROM lessons l JOIN donations d ON d.id = l.sponsor_donation_id WHERE l.student_id = ? AND d.status = 'failed'",
    [userId],
  );
  return Number(r?.n ?? 0) > 0;
}

/** Remet en attente les cours d'un prélèvement échoué (nouvelle carte, ou « Réessayer » de l'équipe). */
export async function releaseFailedCharges(userId: string) {
  await execute(
    `UPDATE lessons l JOIN donations d ON d.id = l.sponsor_donation_id
        SET l.sponsor_donation_id = NULL
      WHERE l.student_id = ? AND d.status = 'failed'`,
    [userId],
  );
}

/**
 * Prélève un parrain pour ses cours terminés non encore prélevés.
 * `force` : ignore le rythme (prélève tout ce qui est terminé) — utilisé par l'équipe.
 */
export async function chargeSponsor(userId: string, force = false): Promise<"paid" | "pending" | "failed" | "skipped"> {
  await migrate();
  const [u] = await query<{ first_name: string; last_name: string; email: string; sponsor_tier: number | null; card_label: string | null; billing_cycle: BillingCycle; stripe_customer_id: string | null; engagement: string; currency: Currency }>(
    "SELECT first_name, last_name, email, sponsor_tier, card_label, billing_cycle, stripe_customer_id, engagement, currency FROM users WHERE id = ?",
    [userId],
  );
  if (!u || u.engagement !== "sponsor" || !u.card_label || !u.stripe_customer_id) return "skipped";
  if (await hasFailedSponsorCharge(userId)) return "skipped";
  const [pendingRow] = await query<{ id: string }>("SELECT id FROM donations WHERE kind = 'parrainage' AND user_id = ? AND status = 'pending' LIMIT 1", [userId]);
  if (pendingRow) return "skipped";

  const lessons = await unbilledLessons(userId, force ? new Date(Date.now() - GRACE_MIN * 60000) : cutoffFor(u.billing_cycle));
  if (!lessons.length) return "skipped";
  const tier = u.sponsor_tier ?? 1;
  const minutes = lessons.reduce((s, l) => s + Number(l.minutes), 0);
  const currency = asCurrency(u.currency);
  const amount = sponsorAmount(minutes, tier, currency);
  const amountCents = Math.round(amount * 100);
  if (amountCents < 100) return "skipped";

  const first = lessons[0].starts_at;
  const last = lessons[lessons.length - 1].starts_at;
  const label = lessons.length === 1 ? `cours du ${shortDate(first)}` : `${lessons.length} cours du ${shortDate(first)} au ${shortDate(last)}`;

  // On « réserve » les cours pour ce don : impossible de les prélever deux fois
  const donationId = randomUUID();
  await execute(
    "INSERT INTO donations (id, kind, user_id, name, email, amount_cents, period, minutes, tier, currency) VALUES (?, 'parrainage', ?, ?, ?, ?, ?, ?, ?, ?)",
    [donationId, userId, `${u.first_name} ${u.last_name}`, u.email, amountCents, label, minutes, tier, currency],
  );
  const ids = lessons.map((l) => l.id);
  await execute(`UPDATE lessons SET sponsor_donation_id = ? WHERE sponsor_donation_id IS NULL AND id IN (${ids.map(() => "?").join(",")})`, [donationId, ...ids]);

  const fail = async (message: string, needsAuth = false) => {
    await execute("UPDATE donations SET status = 'failed', error = ? WHERE id = ?", [message.slice(0, 300), donationId]);
    pushTeam("Un prélèvement a échoué", "/admin/paiements", { body: `${u.first_name} ${u.last_name} : ${money(amount, currency)}. La personne est prévenue par e-mail.` });
    if (needsAuth) {
      // Rare : la banque veut une confirmation pour ce prélèvement. Un clic suffit, avec la carte déjà enregistrée.
      await notify(
        u.email,
        "Votre banque demande une confirmation pour votre don de parrainage",
        `Bonjour ${u.first_name},

Votre banque demande, pour cette fois, de confirmer le prélèvement de votre don de parrainage :
${money(amount, currency)} pour ${formatHours(minutes)} d'étude (${label}).

Confirmez-le en un clic ici (votre carte est déjà enregistrée) :
${siteUrl()}/mon-engagement/confirmer/${donationId}

En attendant, les nouvelles réservations sont en pause.

L'équipe e-team`,
      );
      return "failed" as const;
    }
    await notify(
      u.email,
      "Votre don de parrainage n'a pas pu être prélevé",
      `Bonjour ${u.first_name},

Nous n'avons pas pu prélever votre don de parrainage (${money(amount, currency)} pour ${formatHours(minutes)} d'étude, ${label}).
Raison : ${message}

Merci de vérifier ou de changer votre carte ici (le prélèvement sera relancé automatiquement) :
${siteUrl()}/mon-engagement

L'équipe e-team`,
    );
    return "failed" as const;
  };

  try {
    const customer = await stripe<{ invoice_settings: { default_payment_method: string | null } }>("GET", `customers/${u.stripe_customer_id}`);
    const pm = customer.invoice_settings?.default_payment_method;
    if (!pm) return fail("aucune carte enregistrée");
    const pi = await stripe<{ id: string; status: string }>(
      "POST",
      "payment_intents",
      {
        amount: amountCents,
        currency,
        customer: u.stripe_customer_id,
        payment_method: pm,
        off_session: true,
        confirm: true,
        description: `Parrainage e-team · ${label} · ${formatHours(minutes)} × ${tier}`,
        statement_descriptor_suffix: "PARRAINAGE",
        "metadata[donation_id]": donationId,
      },
      `parrainage-${donationId}`,
    );
    await execute("UPDATE donations SET stripe_id = ? WHERE id = ?", [pi.id, donationId]);
    if (pi.status === "succeeded") {
      await markPaid(donationId);
      return "paid";
    }
    if (pi.status === "processing") return "pending";
    return fail("la banque demande une confirmation", true);
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === "authentication_required") return fail("votre banque demande une confirmation (3-D Secure)", true);
    const reason =
      e.code === "authentication_required"
        ? "votre banque demande une confirmation (3-D Secure)"
        : e.code === "insufficient_funds"
          ? "provision insuffisante"
          : e.code === "expired_card"
            ? "carte expirée"
            : e.code === "card_declined"
              ? "carte refusée"
              : e.message;
    return fail(reason);
  }
}

/** Passe en revue tous les parrains et prélève ceux dont c'est le moment (lancé automatiquement chaque heure). */
export async function runSponsorBilling() {
  await migrate();
  const users = await query<{ id: string }>("SELECT id FROM users WHERE engagement = 'sponsor' AND card_label IS NOT NULL");
  const result = { paid: 0, failed: 0, pending: 0, skipped: 0 };
  for (const u of users) {
    try {
      result[await chargeSponsor(u.id)]++;
    } catch (err) {
      console.error("[e-team] prélèvement parrainage :", err);
    }
  }
  if (result.paid || result.failed) console.log(`[e-team] prélèvements parrainage : ${JSON.stringify(result)}`);
  return result;
}

/** Derniers versements (administration). */
export async function recentDonations(limit = 50) {
  await migrate();
  return query<{ id: string; kind: string; name: string; email: string; amount_cents: number; currency: Currency; status: string; period: string | null; created_at: Date; paid_at: Date | null; error: string | null; dedication: string | null }>(
    "SELECT id, kind, name, email, amount_cents, currency, status, period, created_at, paid_at, error, dedication FROM donations ORDER BY created_at DESC LIMIT ?",
    [limit],
  );
}

/** Versements d'une personne : ceux de son compte, et ceux faits sans se connecter avec la même adresse. */
export async function donationsOf(userId: string, email: string) {
  return query<Awaited<ReturnType<typeof recentDonations>>[number]>(
    "SELECT id, kind, name, email, amount_cents, currency, status, period, created_at, paid_at, error, dedication FROM donations WHERE user_id = ? OR (user_id IS NULL AND email = ?) ORDER BY created_at DESC LIMIT 100",
    [userId, email],
  );
}

/* ---------------- Confirmation d'un prélèvement par le parrain (banque qui demande un code, carte refusée…) ---------------- */

/** Dernier prélèvement de parrainage échoué d'un parrain (ou null). */
export async function failedSponsorDonation(userId: string) {
  const [d] = await query<{ id: string; amount_cents: number; currency: Currency; period: string | null; minutes: number | null; error: string | null }>(
    "SELECT id, amount_cents, currency, period, minutes, error FROM donations WHERE kind = 'parrainage' AND user_id = ? AND status = 'failed' ORDER BY created_at DESC LIMIT 1",
    [userId],
  );
  return d ?? null;
}

/** Page Stripe pour régler soi-même un prélèvement échoué (la banque peut y demander son code). */
export async function sponsorConfirmUrl(user: Customerish, donationId: string, origin: Origin = "site"): Promise<string | null> {
  const [d] = await query<{ amount_cents: number; currency: Currency; period: string | null; status: string }>(
    "SELECT amount_cents, currency, period, status FROM donations WHERE id = ? AND user_id = ? AND kind = 'parrainage'",
    [donationId, user.id],
  );
  if (!d || d.status !== "failed") return null;
  const customer = await ensureCustomer(user);
  const s = await openCheckout(origin, {
    mode: "payment",
    customer,
    locale: "fr",
    // Toujours en euros : pas de conversion en devise locale (et ses ~4 % de frais) proposée au donateur
    "adaptive_pricing[enabled]": false,
    "payment_method_types[0]": "card",
    "line_items[0][quantity]": 1,
    "line_items[0][price_data][currency]": d.currency,
    "line_items[0][price_data][unit_amount]": d.amount_cents,
    "line_items[0][price_data][product_data][name]": `Parrainage e-team · ${d.period ?? "heures d'étude"}`,
    // La carte utilisée ici devient la carte des prochains prélèvements
    "payment_intent_data[setup_future_usage]": "off_session",
    "payment_intent_data[metadata][donation_id]": donationId,
    "payment_intent_data[description]": `Parrainage e-team · ${d.period ?? ""}`,
    "metadata[donation_id]": donationId,
    "metadata[user_id]": user.id,
    "metadata[purpose]": "parrainage",
  }, "mon-engagement", "confirme={CHECKOUT_SESSION_ID}");
  return s.url;
}

type ConfirmSession = {
  id: string;
  status: string;
  payment_status: string;
  customer: string | null;
  metadata: Record<string, string>;
  payment_intent: { id: string; payment_method: { id: string; card?: { brand?: string; last4?: string } } | null } | null;
};

/** Après la confirmation : don marqué payé, carte utilisée gardée pour la suite, réservations débloquées. */
export async function syncSponsorConfirm(sessionId: string, expectedUserId?: string) {
  const s = await stripe<ConfirmSession>("GET", `checkout/sessions/${encodeURIComponent(sessionId)}`, { "expand[0]": "payment_intent.payment_method" });
  const id = s.metadata?.donation_id;
  const userId = s.metadata?.user_id;
  if (s.metadata?.purpose !== "parrainage" || !id || !userId) return false;
  if (expectedUserId && userId !== expectedUserId) return false;
  if (s.status !== "complete" || s.payment_status !== "paid") return false;
  await markPaid(id, s.payment_intent?.id);
  const pm = s.payment_intent?.payment_method;
  if (pm && s.customer) await keepCard(userId, s.customer, pm);
  return true;
}

/* ---------------- Paiement dans l'application mobile (formulaire Stripe natif, sans page web) ---------------- */

/** Ce que l'application ouvre : le formulaire de carte Stripe, ou la page Stripe si le formulaire n'est pas possible. */
export type Sheet = { key: string; secret: string; kind: "setup" | "payment"; id: string };
export type Pay = { sheet: Sheet } | { url: string };

/** Essaie le formulaire natif ; s'il manque la clé publique ou une autorisation chez Stripe, ouvre la page Stripe. */
export async function payFromApp(native: boolean, sheet: () => Promise<Sheet>, url: () => Promise<string>): Promise<Pay> {
  if (native && publishableKey()) {
    try {
      return { sheet: await sheet() };
    } catch (err) {
      console.error("[e-team] paiement dans l'application, on passe par la page Stripe :", (err as Error).message);
    }
  }
  return { url: await url() };
}

type Intent = { id: string; client_secret: string };
const toSheet = (kind: Sheet["kind"], i: Intent): Sheet => ({ key: publishableKey(), secret: i.client_secret, kind, id: i.id });

/** Enregistrer (ou changer) la carte, sans aucun débit. */
export async function cardSheet(user: Customerish): Promise<Sheet> {
  const customer = await ensureCustomer(user);
  return toSheet(
    "setup",
    await stripe<Intent>("POST", "setup_intents", {
      customer,
      usage: "off_session",
      "payment_method_types[0]": "card",
      // La banque valide la carte une fois, maintenant : c'est ce qui permet de prélever ensuite sans redemander de code
      "payment_method_options[card][request_three_d_secure]": "any",
      description: "Parrainage e-team : dons prélevés selon les heures étudiées",
      "metadata[user_id]": user.id,
      "metadata[purpose]": "carte",
    }),
  );
}

/** Don libre, une fois ou chaque mois. */
export async function donationSheet(d: NewDonation): Promise<Sheet> {
  await migrate();
  const id = randomUUID();
  if (!d.monthly) {
    const pi = await stripe<Intent>("POST", "payment_intents", {
      amount: d.amountCents,
      currency: d.currency,
      "payment_method_types[0]": "card",
      description: donationLabel(d),
      "metadata[donation_id]": id,
      "metadata[purpose]": "don",
    });
    await saveDonation(id, d, pi.id);
    return toSheet("payment", pi);
  }
  // Don mensuel : un abonnement, qui ne commence que si le premier paiement passe
  const customer = await stripe<{ id: string }>("POST", "customers", { email: d.email, name: d.name });
  const price = await stripe<{ id: string }>("POST", "prices", { currency: d.currency, unit_amount: d.amountCents, "recurring[interval]": "month", "product_data[name]": donationLabel(d) });
  // Version de l'API fixée : c'est elle qui décide où se trouve le premier paiement dans la réponse
  const sub = await stripe<{ id: string; latest_invoice: { payment_intent: Intent } }>(
    "POST",
    "subscriptions",
    {
      customer: customer.id,
      "items[0][price]": price.id,
      payment_behavior: "default_incomplete",
      "payment_settings[save_default_payment_method]": "on_subscription",
      "payment_settings[payment_method_types][0]": "card",
      "metadata[donation_id]": id,
      "expand[0]": "latest_invoice.payment_intent",
    },
    undefined,
    "2024-06-20",
  );
  const pi = sub.latest_invoice.payment_intent;
  await stripe("POST", `payment_intents/${pi.id}`, { "metadata[donation_id]": id, "metadata[purpose]": "don" });
  await saveDonation(id, d, sub.id);
  return toSheet("payment", pi);
}

/** Régler soi-même un don de parrainage qui n'est pas passé. */
export async function sponsorConfirmSheet(user: Customerish, donationId: string): Promise<Sheet> {
  const [d] = await query<{ amount_cents: number; currency: Currency; period: string | null }>(
    "SELECT amount_cents, currency, period FROM donations WHERE id = ? AND user_id = ? AND kind = 'parrainage' AND status = 'failed'",
    [donationId, user.id],
  );
  if (!d) throw new Error("don déjà réglé");
  return toSheet(
    "payment",
    await stripe<Intent>("POST", "payment_intents", {
      amount: d.amount_cents,
      currency: d.currency,
      customer: await ensureCustomer(user),
      "payment_method_types[0]": "card",
      // La carte utilisée ici devient la carte des prochains prélèvements
      setup_future_usage: "off_session",
      description: `Parrainage e-team · ${d.period ?? ""}`,
      "metadata[donation_id]": donationId,
      "metadata[user_id]": user.id,
      "metadata[purpose]": "parrainage",
    }),
  );
}

/** Résultat d'un paiement fait dans l'application (appelé par elle ET par le webhook). Renvoie le don concerné, s'il y en a un. */
export async function syncIntent(intentId: string, expectedUserId?: string | null): Promise<{ done: boolean; donationId?: string }> {
  const setup = intentId.startsWith("seti_");
  const i = await stripe<{ id: string; status: string; customer: string | null; metadata: Record<string, string>; payment_method: Card | null }>(
    "GET",
    `${setup ? "setup_intents" : "payment_intents"}/${encodeURIComponent(intentId)}`,
    { "expand[0]": "payment_method" },
  );
  const { purpose, user_id: userId, donation_id: donationId } = i.metadata;
  if (purpose !== (setup ? "carte" : "parrainage")) {
    if (setup || purpose !== "don" || !donationId) return { done: false };
    if (i.status === "succeeded") await markPaid(donationId);
    return { done: i.status === "succeeded", donationId };
  }
  if (i.status !== "succeeded" || !userId || !i.customer || !i.payment_method) return { done: false };
  if (expectedUserId !== undefined && userId !== expectedUserId) return { done: false };
  if (!setup && donationId) await markPaid(donationId, i.id);
  await keepCard(userId, i.customer, i.payment_method);
  if (setup) await retryFailed(userId);
  return { done: true, donationId };
}

/** Un don, pour le remerciement affiché. */
export async function donationSummary(id: string) {
  const [row] = await query<{ amount_cents: number; kind: string; status: string; currency: Currency }>("SELECT amount_cents, kind, status, currency FROM donations WHERE id = ?", [id]);
  return row ?? null;
}
