// Données du reçu fiscal (Cerfa n° 11580), reprises du générateur de CERFA de l'association.
// Partagé entre le serveur (fabrication du PDF) et les formulaires.

/** L'association qui reçoit les dons (avis de situation SIRENE). */
export const ASSOCIATION = {
  name: "RESONANCE ETERNELLE",
  address: "8 Boulevard de Magenta",
  postal_code: "75010",
  city: "Paris",
  rna: "W751279497",
  siren: "945380897",
  object:
    "Promouvoir des actions éducatives, sociales, culturelles et humanitaires, notamment à travers la transmission de valeurs éthiques, l'aide aux personnes en difficulté, et le développement de programmes de formation ou de soutien",
};

/** Série propre au site (le générateur de CERFA utilise déjà 2026-0001…) : ET-2026-0001, ET-2026-0002… */
export const RECEIPT_PREFIX = "ET";

export type DonorType = "particulier" | "entreprise";
export const DONOR_TYPES: [DonorType, string][] = [
  ["particulier", "Particulier"],
  ["entreprise", "Entreprise / société"],
];
/** Particulier → article 200 du CGI ; entreprise → article 238 bis. */
export const ARTICLE_FOR_DONOR: Record<DonorType, "200" | "238bis"> = { particulier: "200", entreprise: "238bis" };
export const LEGAL_FORMS = ["SAS", "SASU", "SARL", "EURL", "SA", "SCI", "SNC", "Entreprise individuelle", "Association", "Autre"];

export type TaxInfo = {
  type: DonorType;
  first_name: string;
  last_name: string;
  company_name: string | null;
  legal_form: string | null;
  siren: string | null;
  address: string;
  address2: string | null;
  postal_code: string;
  city: string;
  country: string;
};

export const ARTICLES: [string, string][] = [
  ["200", "200 du CGI"],
  ["238bis", "238 bis du CGI"],
  ["978", "978 du CGI"],
];
export const FORMS: [string, string][] = [
  ["acte_authentique", "Acte authentique"],
  ["sous_seing_prive", "Acte sous seing privé"],
  ["don_manuel", "Déclaration de don manuel"],
  ["autres", "Autres"],
];
export const NATURES: [string, string][] = [
  ["numeraire", "Numéraire"],
  ["titres", "Titres de sociétés cotés"],
  ["autres", "Autres (1)"],
];
export const MODES: [string, string][] = [
  ["especes", "Remise d'espèces"],
  ["cheque", "Chèque"],
  ["virement", "Virement, prélèvement, carte bancaire"],
];
export const QUALITY = "Œuvre ou organisme d'intérêt général";

/* ---------- Montant en toutes lettres (règles françaises traditionnelles) ---------- */

const UNITS = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const TENS = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];

function below100(n: number, final: boolean): string {
  if (n < 20) return UNITS[n];
  const t = Math.floor(n / 10);
  const u = n % 10;
  if (t === 7 || t === 9) {
    if (t === 7 && u === 1) return "soixante et onze";
    return TENS[t] + "-" + UNITS[10 + u];
  }
  if (u === 0) return t === 8 ? (final ? "quatre-vingts" : "quatre-vingt") : TENS[t];
  if (u === 1 && t !== 8) return TENS[t] + " et un";
  return TENS[t] + "-" + UNITS[u];
}

function below1000(n: number, final: boolean): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (h === 0) return below100(r, final);
  let s = h === 1 ? "cent" : UNITS[h] + " cent";
  if (r === 0) {
    if (h > 1 && final) s += "s";
    return s;
  }
  return s + " " + below100(r, final);
}

export function integerToWords(n: number): string {
  n = Math.floor(n);
  if (n === 0) return "zéro";
  const parts: string[] = [];
  const millions = Math.floor(n / 1e6);
  const thousands = Math.floor((n % 1e6) / 1000);
  const rest = n % 1000;
  if (millions) parts.push(below1000(millions, true) + (millions > 1 ? " millions" : " million"));
  if (thousands) parts.push(thousands === 1 ? "mille" : below1000(thousands, false) + " mille");
  if (rest) parts.push(below1000(rest, true));
  return parts.join(" ");
}

export function amountToWords(cents: number): string {
  const euros = Math.floor(cents / 100);
  const c = cents % 100;
  let s = "";
  if (euros > 0) {
    const roundMillion = euros >= 1e6 && euros % 1e6 === 0;
    s = integerToWords(euros) + (roundMillion ? " d'euros" : euros > 1 ? " euros" : " euro");
  }
  if (c > 0) s += (s ? " et " : "") + integerToWords(c) + (c > 1 ? " centimes" : " centime");
  return s || "zéro euro";
}

/** 12345 → "123,45" */
export function formatEuros(cents: number): string {
  const euros = Math.floor(Math.abs(cents) / 100);
  const c = String(Math.abs(cents) % 100).padStart(2, "0");
  return String(euros).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + "," + c;
}

/** "2026-11-29" → "29/11/2026" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

/** Date du jour à Paris, au format AAAA-MM-JJ */
export function parisDate(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
