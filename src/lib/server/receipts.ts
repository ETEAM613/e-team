import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { execute, pool, query } from "./db";
import { migrate } from "./migrate";
import { notify, sendMail, siteUrl } from "./mail";
import { buildCerfaPdf, type ReceiptSnapshot } from "./cerfa-pdf";
import { ARTICLE_FOR_DONOR, ASSOCIATION, formatEuros, LEGAL_FORMS, parisDate, RECEIPT_PREFIX, type DonorType, type TaxInfo } from "@/lib/cerfa";

// Reçus fiscaux (Cerfa n° 11580), comme le générateur de CERFA de l'association :
// - particulier → article 200 du CGI, entreprise → article 238 bis ;
// - « Œuvre ou organisme d'intérêt général », don manuel, numéraire, « virement, prélèvement, carte bancaire » ;
// - numérotation continue par année (ET-2026-0001…), attribuée au moment de l'émission, sans trou ;
// - la signature dessinée par le responsable dans l'administration ;
// - un reçu émis ne change plus jamais (le PDF est gardé tel quel).
// Seuls les dons en euros reçoivent un reçu fiscal français.

const token = () => randomBytes(24).toString("hex");

/* ---------- Signature ---------- */

export async function getSignature(): Promise<string | null> {
  await migrate();
  const [row] = await query<{ v: string }>("SELECT v FROM app_settings WHERE k = 'receipt_signature'");
  return row?.v ?? null;
}

export async function setSignature(dataUrl: string | null) {
  await migrate();
  if (!dataUrl) await execute("DELETE FROM app_settings WHERE k = 'receipt_signature'");
  else
    await execute(
      "INSERT INTO app_settings (k, v, updated_at) VALUES ('receipt_signature', ?, UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE v = VALUES(v), updated_at = UTC_TIMESTAMP()",
      [dataUrl],
    );
}

/* ---------- Coordonnées fiscales du donateur ---------- */

export async function getTaxInfo(email: string): Promise<TaxInfo | null> {
  await migrate();
  const [row] = await query<TaxInfo>(
    "SELECT type, first_name, last_name, company_name, legal_form, siren, address, address2, postal_code, city, country FROM donor_tax_info WHERE email = ?",
    [email.toLowerCase()],
  );
  return row ?? null;
}

/**
 * Les coordonnées et les reçus sont rangés par adresse e-mail, y compris ceux des dons faits sans compte. Un compte ouvert avec l'adresse
 * d'un donateur ne les voit donc qu'après avoir prouvé que cette adresse est à lui (lien « nouveau mot de passe » reçu par e-mail).
 */
export async function ownsDonorFile(user: { id: string; email: string }) {
  await migrate();
  const [r] = await query<{ ok: number }>(
    `SELECT (SELECT email_verified_at IS NOT NULL FROM users WHERE id = ?)
         OR NOT EXISTS (SELECT 1 FROM donations WHERE email = ? AND (user_id IS NULL OR user_id <> ?)) AS ok`,
    [user.id, user.email.toLowerCase(), user.id],
  );
  return !!r?.ok;
}

/** Coordonnées et reçus de la personne connectée. `locked` : des dons existent à cette adresse, mais elle n'est pas encore prouvée. */
export async function donorFile(user: { id: string; email: string }) {
  if (!(await ownsDonorFile(user))) return { locked: true, tax: null, receipts: [] };
  const [tax, receipts] = await Promise.all([getTaxInfo(user.email), receiptsByEmail(user.email)]);
  return { locked: false, tax, receipts };
}

export const DONOR_LOCKED = "Des dons ont déjà été faits avec votre adresse e-mail. Pour protéger ces informations, confirmez d'abord que l'adresse est à vous : déconnectez-vous, puis touchez « Mot de passe oublié » et ouvrez le lien reçu par e-mail.";

export async function saveTaxInfo(email: string, t: TaxInfo) {
  await migrate();
  await execute(
    `INSERT INTO donor_tax_info (email, type, first_name, last_name, company_name, legal_form, siren, address, address2, postal_code, city, country, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE type = VALUES(type), first_name = VALUES(first_name), last_name = VALUES(last_name), company_name = VALUES(company_name),
       legal_form = VALUES(legal_form), siren = VALUES(siren), address = VALUES(address), address2 = VALUES(address2),
       postal_code = VALUES(postal_code), city = VALUES(city), country = VALUES(country), updated_at = UTC_TIMESTAMP()`,
    [email.toLowerCase(), t.type, t.first_name, t.last_name, t.company_name, t.legal_form, t.siren, t.address, t.address2, t.postal_code, t.city, t.country],
  );
}

/** Lit et vérifie les champs « reçu fiscal » d'un formulaire (préfixe `tax_`). */
export function readTaxInfo(formData: FormData): { info: TaxInfo } | { error: string; field: string } {
  const get = (k: string, max: number) => String(formData.get(`tax_${k}`) ?? "").trim().replace(/\s+/g, " ").slice(0, max);
  const type: DonorType = get("type", 20) === "entreprise" ? "entreprise" : "particulier";
  const info: TaxInfo = {
    type,
    first_name: get("first_name", 100),
    last_name: get("last_name", 100),
    company_name: get("company_name", 160) || null,
    legal_form: get("legal_form", 40) || null,
    siren: get("siren", 20).replace(/[\s.-]/g, "") || null,
    address: get("address", 200),
    address2: get("address2", 200) || null,
    postal_code: get("postal_code", 12),
    city: get("city", 100),
    country: get("country", 60) || "France",
  };
  if (type === "entreprise") {
    if (!info.company_name || info.company_name.length < 2) return { error: "Indiquez le nom de l'entreprise (raison sociale).", field: "tax_company_name" };
    if (!info.legal_form || !LEGAL_FORMS.includes(info.legal_form)) return { error: "Choisissez la forme de l'entreprise (SARL, SAS…).", field: "tax_legal_form" };
    if (!info.siren || !/^(\d{9}|\d{14})$/.test(info.siren)) return { error: "Indiquez le numéro SIREN de l'entreprise (9 chiffres).", field: "tax_siren" };
  } else {
    info.company_name = info.legal_form = info.siren = null;
    if (info.first_name.length < 1) return { error: "Indiquez votre prénom (il figurera sur le reçu fiscal).", field: "tax_first_name" };
    if (info.last_name.length < 1) return { error: "Indiquez votre nom (il figurera sur le reçu fiscal).", field: "tax_last_name" };
  }
  if (info.address.length < 4) return { error: "Indiquez votre adresse (obligatoire sur le reçu fiscal).", field: "tax_address" };
  if (!/^[A-Za-z0-9 -]{3,12}$/.test(info.postal_code)) return { error: "Indiquez votre code postal.", field: "tax_postal_code" };
  if (info.city.length < 2) return { error: "Indiquez votre ville.", field: "tax_city" };
  return { info };
}

/* ---------- Émission ---------- */

/** Lien personnel (impossible à deviner) pour compléter ses coordonnées et récupérer ses reçus. */
export async function receiptLinkFor(donationId: string) {
  const [d] = await query<{ receipt_token: string | null }>("SELECT receipt_token FROM donations WHERE id = ?", [donationId]);
  let t = d?.receipt_token;
  if (!t) {
    t = token();
    await execute("UPDATE donations SET receipt_token = ? WHERE id = ? AND receipt_token IS NULL", [t, donationId]);
    const [again] = await query<{ receipt_token: string }>("SELECT receipt_token FROM donations WHERE id = ?", [donationId]);
    t = again.receipt_token;
  }
  return `${siteUrl()}/recu-fiscal/${t}`;
}

export type IssueResult = "issued" | "exists" | "missing_info" | "missing_signature" | "not_eligible";

type DonationRow = { id: string; email: string; amount_cents: number; currency: string; status: string; paid_at: Date | null; no_receipt: number };

/** Crée le reçu d'un don payé en euros, puis l'envoie par e-mail avec le PDF. */
export async function issueReceipt(donationId: string, { send = true } = {}): Promise<IssueResult> {
  await migrate();
  const [d] = await query<DonationRow>("SELECT id, email, amount_cents, currency, status, paid_at, no_receipt FROM donations WHERE id = ?", [donationId]);
  if (!d || d.status !== "paid" || d.currency !== "eur" || d.no_receipt || !d.paid_at) return "not_eligible";
  const [existing] = await query<{ id: string }>("SELECT id FROM tax_receipts WHERE donation_id = ?", [donationId]);
  if (existing) return "exists";
  const donor = await getTaxInfo(d.email);
  if (!donor) return "missing_info";
  const signature = await getSignature();
  if (!signature) return "missing_signature";

  const now = new Date();
  const issuedAt = parisDate(now);
  const year = Number(issuedAt.slice(0, 4));
  const snapshot: ReceiptSnapshot = {
    asso: ASSOCIATION,
    donor,
    donation: { amount_cents: d.amount_cents, date: parisDate(new Date(d.paid_at)), article: ARTICLE_FOR_DONOR[donor.type], form: "don_manuel", nature: "numeraire", mode: "virement" },
  };
  const donorName = donor.type === "entreprise" ? donor.company_name! : `${donor.first_name} ${donor.last_name.toUpperCase()}`;
  const id = randomUUID();
  const t = token();

  // Numéro et reçu dans la même transaction : en cas d'échec, le numéro n'est pas consommé (pas de trou).
  const conn = await pool().getConnection();
  let numberLabel: string;
  let pdf: Uint8Array;
  try {
    await conn.beginTransaction();
    const [res] = await conn.execute(
      "INSERT INTO tax_receipt_counters (year, last) VALUES (?, LAST_INSERT_ID(1)) ON DUPLICATE KEY UPDATE last = LAST_INSERT_ID(last + 1)",
      [year],
    );
    const seq = (res as { insertId: number }).insertId;
    numberLabel = `${RECEIPT_PREFIX}-${year}-${String(seq).padStart(4, "0")}`;
    pdf = await buildCerfaPdf({ number_label: numberLabel, issued_at: issuedAt, snapshot }, signature);
    await conn.execute(
      `INSERT INTO tax_receipts (id, donation_id, number_label, year, email, donor_name, donor_type, amount_cents, donation_date, snapshot, pdf, token, issued_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
      [id, donationId, numberLabel, year, d.email, donorName, donor.type, d.amount_cents, snapshot.donation.date, JSON.stringify(snapshot), Buffer.from(pdf), t],
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if ((err as { errno?: number }).errno === 1062) return "exists"; // émis en même temps par une autre requête
    throw err;
  } finally {
    conn.release();
  }
  if (send) await emailReceipt(id).catch((err) => console.error("[e-team] envoi du reçu fiscal :", err));
  return "issued";
}

/** Envoie (ou renvoie) un reçu par e-mail, PDF en pièce jointe. */
export async function emailReceipt(receiptId: string) {
  const [r] = await query<{ number_label: string; email: string; donor_name: string; amount_cents: number; pdf: Buffer; token: string }>(
    "SELECT number_label, email, donor_name, amount_cents, pdf, token FROM tax_receipts WHERE id = ?",
    [receiptId],
  );
  if (!r) return;
  await sendMail(
    r.email,
    `Votre reçu fiscal n° ${r.number_label}`,
    `Bonjour,

Voici votre reçu fiscal n° ${r.number_label} pour votre don de ${formatEuros(r.amount_cents)} € à l'association ${ASSOCIATION.name} (e-team).

Il est joint à cet e-mail (PDF). Vous pouvez aussi le télécharger ici :
${siteUrl()}/recu/${r.token}

Conservez-le : il peut vous être demandé par l'administration fiscale pour justifier la réduction d'impôt.

Merci pour votre générosité,
L'équipe e-team`,
    [{ filename: `Recu-fiscal-${r.number_label}.pdf`, content: r.pdf, contentType: "application/pdf" }],
  );
  await execute("UPDATE tax_receipts SET emailed_at = UTC_TIMESTAMP() WHERE id = ?", [receiptId]);
}

/** Émet tous les reçus en attente (d'un donateur, ou de tout le monde). */
export async function issuePendingReceipts(email?: string) {
  await migrate();
  const rows = await query<{ id: string }>(
    `SELECT d.id FROM donations d LEFT JOIN tax_receipts r ON r.donation_id = d.id
      WHERE d.status = 'paid' AND d.currency = 'eur' AND d.no_receipt = 0 AND r.id IS NULL ${email ? "AND d.email = ?" : ""}
      ORDER BY d.paid_at`,
    email ? [email.toLowerCase()] : [],
  );
  let issued = 0;
  for (const r of rows) {
    try {
      if ((await issueReceipt(r.id)) === "issued") issued++;
    } catch (err) {
      console.error("[e-team] reçu fiscal :", err);
    }
  }
  return issued;
}

/** Appelé quand un don est payé : émet le reçu, ou envoie le lien pour compléter l'adresse. */
export async function afterDonationPaid(donationId: string) {
  const result = await issueReceipt(donationId);
  if (result === "missing_info") {
    const [d] = await query<{ email: string; name: string }>("SELECT email, name FROM donations WHERE id = ?", [donationId]);
    // Un seul rappel par jour au maximum (les parrains peuvent être prélevés après chaque cours)
    const [recent] = await query<{ n: number }>(
      "SELECT COUNT(*) AS n FROM donations WHERE email = ? AND receipt_token IS NOT NULL AND created_at > UTC_TIMESTAMP() - INTERVAL 1 DAY AND id <> ?",
      [d.email, donationId],
    );
    const link = await receiptLinkFor(donationId);
    if (Number(recent?.n ?? 0) > 0) return result;
    await notify(
      d.email,
      "Votre reçu fiscal : il manque votre adresse",
      `Bonjour ${d.name},

Pour établir votre reçu fiscal (réduction d'impôt), il nous manque votre adresse postale. Cela prend une minute :
${link}

Dès que c'est fait, votre reçu vous est envoyé automatiquement par e-mail.

Merci,
L'équipe e-team`,
    );
  }
  return result;
}

/* ---------- Lecture ---------- */

export type ReceiptRow = { id: string; number_label: string; email: string; donor_name: string; donor_type: DonorType; amount_cents: number; donation_date: Date; issued_at: Date; emailed_at: Date | null; token: string };

export async function listReceipts(limit = 200) {
  await migrate();
  return query<ReceiptRow>(
    "SELECT id, number_label, email, donor_name, donor_type, amount_cents, donation_date, issued_at, emailed_at, token FROM tax_receipts ORDER BY issued_at DESC, number_label DESC LIMIT ?",
    [limit],
  );
}

export async function receiptsByEmail(email: string) {
  await migrate();
  return query<ReceiptRow & { donation_id: string }>(
    "SELECT id, donation_id, number_label, email, donor_name, donor_type, amount_cents, donation_date, issued_at, emailed_at, token FROM tax_receipts WHERE email = ? ORDER BY issued_at DESC",
    [email.toLowerCase()],
  );
}

/** Dons payés en euros sans reçu (et pourquoi). */
export async function pendingReceipts() {
  await migrate();
  return query<{ id: string; name: string; email: string; amount_cents: number; paid_at: Date; kind: string; has_info: number }>(
    `SELECT d.id, d.name, d.email, d.amount_cents, d.paid_at, d.kind, (t.email IS NOT NULL) AS has_info
       FROM donations d LEFT JOIN tax_receipts r ON r.donation_id = d.id LEFT JOIN donor_tax_info t ON t.email = d.email
      WHERE d.status = 'paid' AND d.currency = 'eur' AND d.no_receipt = 0 AND r.id IS NULL
      ORDER BY d.paid_at DESC LIMIT 200`,
  );
}

/** Bilan par année (pour la déclaration annuelle). */
export async function receiptTotals() {
  await migrate();
  return query<{ year: number; n: number; total: number; particuliers: number; entreprises: number }>(
    `SELECT year, COUNT(*) AS n, SUM(amount_cents) AS total,
            SUM(CASE WHEN donor_type = 'particulier' THEN amount_cents ELSE 0 END) AS particuliers,
            SUM(CASE WHEN donor_type = 'entreprise' THEN amount_cents ELSE 0 END) AS entreprises
       FROM tax_receipts GROUP BY year ORDER BY year DESC`,
  );
}

export async function receiptPdfByToken(t: string) {
  if (!/^[0-9a-f]{48}$/.test(t)) return null;
  await migrate();
  const [r] = await query<{ number_label: string; pdf: Buffer }>("SELECT number_label, pdf FROM tax_receipts WHERE token = ?", [t]);
  return r ?? null;
}

/** Don retrouvé par son lien personnel « compléter mon reçu ». */
export async function donationByReceiptToken(t: string) {
  if (!/^[0-9a-f]{48}$/.test(t)) return null;
  await migrate();
  const [d] = await query<{ id: string; email: string; name: string; currency: string }>("SELECT id, email, name, currency FROM donations WHERE receipt_token = ?", [t]);
  return d ?? null;
}

/** Aperçu (non valable) pour vérifier la signature dans l'administration. */
export async function previewPdf() {
  const signature = await getSignature();
  return buildCerfaPdf(
    {
      number_label: `${RECEIPT_PREFIX}-APERCU`,
      issued_at: parisDate(new Date()),
      preview: true,
      snapshot: {
        asso: ASSOCIATION,
        donor: { type: "particulier", first_name: "Prénom", last_name: "Exemple", company_name: null, legal_form: null, siren: null, address: "1 rue de l'Exemple", address2: null, postal_code: "75001", city: "Paris", country: "France" },
        donation: { amount_cents: 2600, date: parisDate(new Date()), article: "200", form: "don_manuel", nature: "numeraire", mode: "virement" },
      },
    },
    signature,
  );
}
