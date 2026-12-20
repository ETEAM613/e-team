import "server-only";
import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont, type PDFImage } from "pdf-lib";
import { amountToWords, ARTICLES, FORMS, formatDate, formatEuros, MODES, NATURES, QUALITY, type TaxInfo } from "@/lib/cerfa";

// Fabrication du reçu fiscal (modèle Cerfa n° 11580) en PDF — même mise en page que le générateur de CERFA.

export type ReceiptSnapshot = {
  asso: { name: string; address: string; postal_code: string; city: string; rna: string; siren: string; object: string };
  donor: TaxInfo;
  donation: { amount_cents: number; date: string; article: string; form: string; nature: string; mode: string };
};

const WIN_ANSI_EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";

/** Les polices standard du PDF ne connaissent que l'alphabet latin : on remplace le reste. */
export function pdfSafe(text: unknown): string {
  const s = String(text ?? "").replace(/[\u00a0\u202f\u2007\u2009]/g, " ").replace(/[\r\n\t]+/g, " ");
  let out = "";
  for (const ch of s) {
    const code = ch.codePointAt(0)!;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WIN_ANSI_EXTRA.includes(ch)) out += ch;
    else {
      const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      out += base && [...base].every((b) => b.codePointAt(0)! >= 0x20 && b.codePointAt(0)! <= 0x7e) ? base : "?";
    }
  }
  return out;
}

export async function buildCerfaPdf(receipt: { number_label: string; issued_at: string; snapshot: ReceiptSnapshot; preview?: boolean }, signatureDataUrl: string | null) {
  const { asso, donor, donation } = receipt.snapshot;
  const pdf = await PDFDocument.create();
  pdf.setTitle(pdfSafe(`Reçu fiscal n° ${receipt.number_label} – ${asso.name}`));
  pdf.setAuthor(pdfSafe(asso.name));
  pdf.setSubject("Reçu au titre des dons à certains organismes d'intérêt général");
  pdf.setCreator("e-team");
  pdf.setProducer("e-team");

  const W = 595.28;
  const H = 841.89;
  const M = 34;
  const CW = W - 2 * M;
  const page = pdf.addPage([W, H]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const INK = rgb(0.08, 0.1, 0.14);
  const GREY = rgb(0.38, 0.41, 0.47);
  const LINE = rgb(0.45, 0.48, 0.53);
  const FILL = rgb(0.92, 0.93, 0.95);
  type Color = typeof INK;

  let y = M;
  const width = (s: string, f: PDFFont, size: number) => f.widthOfTextAtSize(pdfSafe(s), size);

  function draw(s: string, x: number, top: number, { size = 9, font = regular, color = INK }: { size?: number; font?: PDFFont; color?: Color } = {}) {
    page.drawText(pdfSafe(s), { x, y: H - top - size * 0.78, size, font, color });
  }

  function wrap(s: string, font: PDFFont, size: number, maxW: number) {
    const words = pdfSafe(s).split(" ").filter(Boolean);
    const lines: string[] = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? cur + " " + w : w;
      if (font.widthOfTextAtSize(test, size) <= maxW) cur = test;
      else {
        if (cur) lines.push(cur);
        if (font.widthOfTextAtSize(w, size) > maxW) {
          let part = "";
          for (const ch of w) {
            if (font.widthOfTextAtSize(part + ch, size) > maxW) {
              lines.push(part);
              part = ch;
            } else part += ch;
          }
          cur = part;
        } else cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [""];
  }

  function para(s: string, x: number, maxW: number, { size = 8.5, font = regular, color = INK, lh = size * 1.3 }: { size?: number; font?: PDFFont; color?: Color; lh?: number } = {}) {
    const lines = wrap(s, font, size, maxW);
    lines.forEach((l, i) => draw(l, x, y + i * lh, { size, font, color }));
    y += lines.length * lh;
  }

  function field(labelText: string, value: string | null | undefined, x: number, maxW: number, { size = 9, valueFont = bold, maxLines = 4 }: { size?: number; valueFont?: PDFFont; maxLines?: number } = {}) {
    const lh = size * 1.35;
    const lw = width(labelText, regular, size) + 4;
    draw(labelText, x, y, { size, color: GREY });
    const lines = wrap(value || "—", valueFont, size, maxW - lw).slice(0, maxLines);
    lines.forEach((l, i) => draw(l, x + lw, y + i * lh, { size, font: valueFont }));
    return lines.length * lh;
  }

  function checkbox(x: number, top: number, checked: boolean, s = 7) {
    page.drawRectangle({ x, y: H - top - s, width: s, height: s, borderColor: INK, borderWidth: 0.7 });
    if (checked) {
      const p = 1.4;
      page.drawLine({ start: { x: x + p, y: H - top - p }, end: { x: x + s - p, y: H - top - s + p }, thickness: 1.1, color: INK });
      page.drawLine({ start: { x: x + p, y: H - top - s + p }, end: { x: x + s - p, y: H - top - p }, thickness: 1.1, color: INK });
    }
  }

  function checkLine(text: string, x: number, maxW: number, size = 10, lh = 13) {
    const s = Math.max(6.5, size * 0.82);
    checkbox(x, y + size * 0.08, true, s);
    const lines = wrap(text, bold, size, maxW - s - 5);
    lines.forEach((l, i) => draw(l, x + s + 5, y + i * lh, { size, font: bold }));
    y += lines.length * lh;
  }

  function inlineChecks(labelText: string, items: [boolean, string][], x: number, maxW: number, size = 9, lh = 14) {
    const maxX = x + maxW;
    let cx = x;
    if (labelText) {
      draw(labelText, x, y, { size, font: bold });
      cx += width(labelText, bold, size) + 8;
    }
    const s = Math.max(7, size * 0.82);
    for (const [checked, text] of items) {
      const f = checked ? bold : regular;
      const w = s + 5 + width(text, f, size) + 14;
      if (cx + w > maxX && cx > x + 20) {
        y += lh;
        cx = x + 12;
      }
      checkbox(cx, y + size * 0.06, checked, s);
      draw(text, cx + s + 5, y, { size, font: f });
      cx += w;
    }
    y += lh;
  }

  function sectionStart(title: string) {
    const top = y;
    page.drawRectangle({ x: M, y: H - top - 16, width: CW, height: 16, color: FILL });
    draw(title, M + 8, top + 4, { size: 9.5, font: bold });
    y = top + 16 + 7;
    return top;
  }

  function sectionEnd(top: number) {
    y += 3;
    page.drawRectangle({ x: M, y: H - y, width: CW, height: y - top, borderColor: LINE, borderWidth: 0.8 });
    y += 8;
  }

  async function embedImage(dataUrl: string | null): Promise<PDFImage | null> {
    if (!dataUrl) return null;
    try {
      return dataUrl.startsWith("data:image/png") ? await pdf.embedPng(dataUrl) : await pdf.embedJpg(dataUrl);
    } catch {
      return null;
    }
  }

  // ----- En-tête -----
  draw("Cerfa n° 11580", W - M - width("Cerfa n° 11580", regular, 7), y - 14, { size: 7, color: GREY });
  const boxW = 148;
  const boxX = W - M - boxW;
  page.drawRectangle({ x: boxX, y: H - y - 46, width: boxW, height: 46, borderColor: INK, borderWidth: 1 });
  draw("Numéro d'ordre du reçu", boxX + 8, y + 7, { size: 7.5, color: GREY });
  draw(receipt.number_label, boxX + 8, y + 21, { size: 15, font: bold });
  const titleW = boxX - M - 12;
  const headTop = y;
  y += 2;
  para("Reçu au titre des dons à certains organismes d'intérêt général", M, titleW, { size: 13, font: bold, lh: 16 });
  y += 3;
  para("Articles 200, 238 bis et 978 du code général des impôts (CGI)", M, titleW, { size: 8.5, color: GREY, lh: 11 });
  y = Math.max(y, headTop + 58) + 10;

  // ----- Bénéficiaire -----
  let top = sectionStart("Bénéficiaire des versements");
  const IX = M + 10;
  const IW = CW - 20;
  y += field("Nom ou dénomination :", asso.name, IX, IW, { size: 10.5 });
  y += 2;
  y += field("Adresse :", `${asso.address}, ${asso.postal_code} ${asso.city}`, IX, IW, { valueFont: regular, size: 9.5 });
  y += 2;
  y += field("Objet :", asso.object, IX, IW, { valueFont: regular, size: 9.5, maxLines: 4 });
  y += 2;
  y += field("Identification :", `N° RNA : ${asso.rna}   –   SIREN : ${asso.siren}`, IX, IW, { valueFont: regular, size: 9.5 });
  y += 6;
  checkLine(QUALITY, IX, IW);
  sectionEnd(top);

  // ----- Donateur -----
  top = sectionStart("Donateur");
  const half = IW / 2;
  if (donor.type === "entreprise") {
    y += field("Dénomination :", donor.company_name, IX, IW, { size: 10.5, maxLines: 2 });
    y += 2;
    const f1 = field("Forme juridique :", donor.legal_form, IX, half - 8, { valueFont: regular, size: 9.5 });
    const siren = String(donor.siren || "").replace(/^(\d{3})(\d{3})(\d{3})(\d{5})?$/, (_m, a, b, c, d) => [a, b, c, d].filter(Boolean).join(" "));
    const f2 = field("SIREN :", siren, IX + half, half, { valueFont: regular, size: 9.5 });
    y += Math.max(f1, f2);
    const rep = [donor.first_name, donor.last_name ? donor.last_name.toUpperCase() : ""].filter(Boolean).join(" ");
    if (rep) {
      y += 2;
      y += field("Représentée par :", rep, IX, IW, { valueFont: regular, size: 9.5 });
    }
  } else {
    const h1 = field("Nom :", donor.last_name.toUpperCase(), IX, half - 8, { size: 10.5, maxLines: 2 });
    const h2 = field("Prénoms :", donor.first_name, IX + half, half, { size: 10.5, maxLines: 2 });
    y += Math.max(h1, h2);
  }
  y += 2;
  y += field("Adresse :", [donor.address, donor.address2].filter(Boolean).join(", "), IX, IW, { valueFont: regular, size: 9.5, maxLines: 2 });
  y += 2;
  const h3 = field("Code postal :", donor.postal_code, IX, half - 8, { valueFont: regular, size: 9.5 });
  const h4 = field("Commune :", donor.city, IX + half, half, { valueFont: regular, size: 9.5, maxLines: 2 });
  y += Math.max(h3, h4);
  if (donor.country && !/^france$/i.test(donor.country)) y += field("Pays :", donor.country, IX, IW, { valueFont: regular, size: 9.5 });
  sectionEnd(top);

  // ----- Don -----
  top = sectionStart("Montant, date et nature du don");
  para("Le bénéficiaire reconnaît avoir reçu au titre des dons et versements ouvrant droit à réduction d'impôt, la somme de :", IX, IW, { size: 9.5 });
  y += 4;
  const amountText = `***  ${formatEuros(donation.amount_cents)} euros  ***`;
  page.drawRectangle({ x: IX, y: H - y - 28, width: IW, height: 28, color: FILL, borderColor: LINE, borderWidth: 0.6 });
  draw(amountText, IX + (IW - width(amountText, bold, 16)) / 2, y + 6.5, { size: 16, font: bold });
  y += 36;
  y += field("Somme en toutes lettres :", amountToWords(donation.amount_cents), IX, IW, { size: 10, maxLines: 3 });
  y += 2;
  y += field("Date du versement ou du don :", formatDate(donation.date), IX, IW, { size: 10 });
  y += 6;
  para("Le bénéficiaire certifie sur l'honneur que les dons et versements qu'il reçoit ouvrent droit à la réduction d'impôt prévue à l'article :", IX, IW, { size: 9.5 });
  y += 3;
  inlineChecks("", ARTICLES.map(([c, l]) => [c === donation.article, l]), IX, IW);
  y += 2;
  inlineChecks("Forme du don :", FORMS.map(([c, l]) => [c === donation.form, l]), IX, IW);
  inlineChecks("Nature du don :", NATURES.map(([c, l]) => [c === donation.nature, l]), IX, IW);
  inlineChecks("En cas de don en numéraire, mode de versement du don :", MODES.map(([c, l]) => [donation.nature === "numeraire" && c === donation.mode, l]), IX, IW);
  y += 3;
  para("(1) notamment : abandon de revenus ou de produits ; frais engagés par les bénévoles, dont ils renoncent expressément au remboursement.", IX, IW, {
    size: 7.5,
    font: italic,
    color: GREY,
    lh: 9.5,
  });
  sectionEnd(top);

  // ----- Date et signature (sans nom de signataire) -----
  const sigX = M + CW / 2 + 10;
  const sigW = CW / 2 - 10;
  const sigTop = y + 6;
  draw("Date et signature", sigX, sigTop, { size: 10.5, font: bold });
  draw(`Fait à ${asso.city}, le ${formatDate(receipt.issued_at)}`, sigX, sigTop + 16, { size: 10 });
  const signature = await embedImage(signatureDataUrl);
  if (signature) {
    const r = Math.min(Math.min(200, sigW) / signature.width, 75 / signature.height, 1.5);
    const w = signature.width * r;
    const h = signature.height * r;
    page.drawImage(signature, { x: sigX, y: H - (sigTop + 34) - h, width: w, height: h });
  }
  y = sigTop;
  const noteW = CW / 2 - 20;
  para("Reçu établi par voie électronique.", M + 10, noteW, { size: 8, color: GREY, lh: 11 });
  para("Conservez ce document : il peut vous être demandé par l'administration fiscale pour justifier la réduction d'impôt.", M + 10, noteW, { size: 8, color: GREY, lh: 11 });

  // ----- Pied de page -----
  draw(`${asso.name} – ${asso.address}, ${asso.postal_code} ${asso.city} – Reçu n° ${receipt.number_label}`, M, H - M + 6, { size: 6.5, color: GREY });

  if (receipt.preview) {
    page.drawText("APERCU - NON VALABLE", { x: 95, y: 250, size: 52, font: bold, color: rgb(0.85, 0.15, 0.15), opacity: 0.18, rotate: degrees(35) });
  }
  return pdf.save();
}
