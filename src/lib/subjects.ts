// Catalogue des matières d'e-team (document « Barre de recherche – Études de Torah »).
// Trois listes : hommes, femmes, enfants. Certaines matières ont des sous-choix en cascade
// (Guemara : type d'étude + traité ; Michna : traité ; Halakha : partie puis thème).
//
// Ce qu'un enseignant enseigne est enregistré sous forme de « jetons » :
//   "guemara"                    → enseigne la Guemara
//   "guemara|type:iyoun"         → … en Iyoun
//   "guemara|traite:berakhot"    → … le traité Bérakhot
//   "halakha|partie:oh"          → Halakha, partie Ora'h 'Haïm
//   "halakha|theme:oh-chabbat"   → … thème Lois du Chabbat
// Si aucun sous-choix n'est coché pour un niveau, l'enseignant est considéré « pour tout ».

export type SubjectAudience = "homme" | "femme" | "enfant";

export type Option = { id: string; label: string; sub?: Dim };
export type Dim = { id: string; label: string; options: Option[] };
export type Subject = { id: string; label: string; desc?: string; dims?: Dim[] };

const opts = (labels: string[], prefix = "") =>
  labels.map((label) => ({
    id:
      prefix +
      label
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
    label,
  }));

const TRAITES_GUEMARA = opts([
  "Bérakhot", "Chabbat", "Erouvin", "Pessa’him", "Yoma", "Soukka", "Beitsa", "Roch Hachana", "Ta’anit", "Meguilla",
  "Moèd Katan", "‘Haguiga", "Yévamot", "Ketoubot", "Nedarim", "Nazir", "Sota", "Guittin", "Kidouchin", "Bava Kama",
  "Bava Metsia", "Bava Batra", "Sanhédrin", "Makot", "Chevouot", "Avoda Zara", "Horayot", "Zevachim", "Menakhot",
  "‘Houlîn", "Bekhorot", "Arakhin", "Temoura", "Keritot", "Meïla", "Tamid", "Nidda",
]);

const TRAITES_MICHNA = opts([
  "Bérakhot", "Chabbat", "Erouvin", "Pessa’him", "Chekalim", "Yoma", "Soukka", "Beitsa", "Roch Hachana", "Ta’anit",
  "Meguilla", "Moèd Katan", "‘Haguiga", "Yévamot", "Ketoubot", "Nedarim", "Nazir", "Sota", "Guittin", "Kidouchin",
  "Bava Kama", "Bava Metsia", "Bava Batra", "Sanhédrin", "Makot", "Chevouot", "Edouyot", "Avoda Zara", "Avot", "Horayot",
  "Zevachim", "Menakhot", "‘Houlîn", "Bekhorot", "Arakhin", "Temoura", "Keritot", "Meïla", "Tamid", "Midot", "Kinnim",
  "Kélim", "Ohalot", "Negaïm", "Para", "Tohorot", "Mikvaot", "Nidda", "Makhchirine", "Zavim", "Tevoull Yom", "Yadayim",
  "Oktzin",
]);

const HALAKHA_PARTIES: Option[] = [
  {
    id: "oh",
    label: "Ora’h ‘Haïm — quotidien, Chabbat et fêtes",
    sub: {
      id: "theme",
      label: "Thème",
      options: opts(
        ["Lois du lever et de la journée", "Birkot Néhenin et autres lois générales", "Lois du Chabbat", "Erouvin et Roch ‘Hodech", "Lois de Pessa’h", "Fêtes et moments particuliers"],
        "oh-",
      ),
    },
  },
  {
    id: "yd",
    label: "Yoré Déa — alimentaires, pureté, agricoles",
    sub: { id: "theme", label: "Thème", options: opts(["Ché’hita", "Tréfot", "Bassar Be’halav", "Troumot, Ma’asserot, Orla, Chémita", "Lois de Niddah"], "yd-") },
  },
  {
    id: "hm",
    label: "Hochen Michpat — civiles et commerciales",
    sub: {
      id: "theme",
      label: "Thème",
      options: opts(
        ["Propriété et acquisitions", "Vols et dommages", "Prêts et intérêts", "Témoignages et jugements", "Litiges et contrats", "Héritages et voisinage", "Droit du travail et responsabilités"],
        "hm-",
      ),
    },
  },
  {
    id: "eh",
    label: "Even HaEzer — mariage et statut personnel",
    sub: {
      id: "theme",
      label: "Thème",
      options: opts(["Fiançailles et mariage", "Divorce et Guittin", "Ketouba", "Yiboum et ‘Halitsa", "Conversion", "Statut personnel", "Obligations conjugales"], "eh-"),
    },
  },
];

export const CATALOG: Record<SubjectAudience, { label: string; subjects: Subject[] }> = {
  homme: {
    label: "Études pour hommes",
    subjects: [
      {
        id: "guemara",
        label: "Guemara",
        desc: "Talmud avec ses commentaires",
        dims: [
          { id: "type", label: "Type d'étude", options: [{ id: "iyoun", label: "Iyoun — étude approfondie" }, { id: "bekiyout", label: "Bekiyout — étude en survol" }] },
          { id: "traite", label: "Traité (massekhet)", options: TRAITES_GUEMARA },
        ],
      },
      { id: "michna", label: "Michna", desc: "Étude des Michnayot", dims: [{ id: "traite", label: "Traité (massekhet)", options: TRAITES_MICHNA }] },
      { id: "halakha", label: "Halakha", desc: "Lois juives pratiques", dims: [{ id: "partie", label: "Partie", options: HALAKHA_PARTIES }] },
      { id: "mariage", label: "Préparation au mariage", desc: "Pour les futurs mariés" },
      { id: "moussar", label: "Moussar", desc: "Éthique juive et travail sur soi" },
      { id: "mahchava", label: "Mahchava", desc: "Pensée juive" },
      { id: "paracha", label: "Paracha", desc: "Étude hebdomadaire de la Torah" },
      { id: "rambam", label: "Rambam", desc: "Lois de Maïmonide" },
      { id: "emouna", label: "Emouna", desc: "Foi et confiance en D.ieu" },
      { id: "agada", label: "Agada", desc: "Récits du Talmud" },
      { id: "histoire", label: "Histoire juive" },
      { id: "fetes", label: "Étude des fêtes" },
      { id: "autre", label: "Autre sujet", desc: "À définir ensemble" },
    ],
  },
  femme: {
    label: "Études pour femmes",
    subjects: [
      { id: "f-lois-femme", label: "Lois de la femme juive", desc: "Nidda / Taharat Hamichpa’ha" },
      { id: "f-mariage", label: "Préparation au mariage", desc: "Pour les futures mariées" },
      { id: "f-tsniout", label: "Tsniout" },
      { id: "f-moussar", label: "Moussar féminin", desc: "Éthique et développement personnel" },
      { id: "f-tehilim", label: "Téhilim", desc: "Étude des psaumes de David" },
      { id: "f-emouna", label: "Emouna", desc: "Foi et vision juive du monde" },
      { id: "f-paracha", label: "Paracha", desc: "Étude hebdomadaire de la Torah" },
      { id: "f-figures", label: "Figures féminines", desc: "Personnages féminins de la Torah" },
      { id: "f-maison", label: "Lois de la maison juive", desc: "Chabbat, fêtes, cacherout…" },
      { id: "f-meguilot", label: "Étude des Meguillot", desc: "Ruth, Esther, Kohelet…" },
      { id: "f-autre", label: "Autre sujet", desc: "À définir ensemble" },
    ],
  },
  enfant: {
    label: "Cours pour enfants",
    subjects: [
      { id: "e-revision", label: "Révision scolaire", desc: "Matières de Kodech vues à l’école" },
      { id: "e-paracha", label: "Paracha / Bar Mitsva", desc: "Apprentissage de la Paracha" },
      { id: "e-tefila", label: "Téfila", desc: "Apprentissage des prières" },
      { id: "e-fetes", label: "Fêtes juives", desc: "Lois et coutumes" },
      { id: "e-avot", label: "Pirkei Avot", desc: "Version adaptée aux enfants" },
      { id: "e-moussar", label: "Moussar pour enfants", desc: "Valeurs juives de base" },
      { id: "e-lecture", label: "Lecture hébraïque", desc: "Apprentissage Alef-Bet" },
      { id: "e-hazanout", label: "Hazanout", desc: "Chants" },
      { id: "e-autre", label: "Autre sujet", desc: "À définir ensemble" },
    ],
  },
};

const ALL: Subject[] = [...CATALOG.homme.subjects, ...CATALOG.femme.subjects, ...CATALOG.enfant.subjects];
export const getSubject = (id: string) => ALL.find((s) => s.id === id);
export const audienceOf = (subjectId: string): SubjectAudience =>
  subjectId.startsWith("f-") ? "femme" : subjectId.startsWith("e-") ? "enfant" : "homme";

/** Catalogues proposés à un enseignant selon son genre (et s'il enseigne aux enfants). */
export function teacherCatalogs(gender: "homme" | "femme", kids: boolean): SubjectAudience[] {
  return kids ? [gender, "enfant"] : [gender];
}

/* ---------- Jetons ---------- */

export const tok = (subject: string, dim?: string, opt?: string) => (dim ? `${subject}|${dim}:${opt}` : subject);

function parseTok(t: string) {
  const [subject, rest] = t.split("|");
  if (!rest) return { subject };
  const [dim, opt] = rest.split(":");
  return { subject, dim, opt };
}

/** Garde uniquement les jetons valides du catalogue (sécurité côté serveur). */
export function validTokens(tokens: string[]): string[] {
  const out = new Set<string>();
  for (const t of tokens) {
    const p = parseTok(t);
    const s = getSubject(p.subject);
    if (!s) continue;
    if (!p.dim) {
      out.add(s.id);
      continue;
    }
    for (const d of s.dims ?? []) {
      if (d.id === p.dim && d.options.some((o) => o.id === p.opt)) out.add(t);
      for (const o of d.options) if (o.sub?.id === p.dim && o.sub.options.some((x) => x.id === p.opt)) out.add(t);
    }
  }
  // Un sous-choix sans la matière elle-même n'a pas de sens : on ajoute la matière
  for (const t of [...out]) out.add(parseTok(t).subject);
  return [...out];
}

/** Matières principales (sans le détail), dans l'ordre du catalogue. */
export function subjectIds(tokens: string[]) {
  const set = new Set(tokens.map((t) => parseTok(t).subject));
  return ALL.filter((s) => set.has(s.id)).map((s) => s.id);
}

/** Texte lisible : « Guemara — Iyoun · Bérakhot, Chabbat ». */
export function describe(tokens: string[]): { id: string; label: string; details: string }[] {
  const set = new Set(tokens);
  return subjectIds(tokens).map((id) => {
    const s = getSubject(id)!;
    const parts: string[] = [];
    for (const d of s.dims ?? []) {
      const chosen = d.options.filter((o) => set.has(tok(id, d.id, o.id)));
      if (chosen.length) parts.push(chosen.map((o) => o.label.split(" — ")[0]).join(", "));
      for (const o of chosen) {
        if (!o.sub) continue;
        const subs = o.sub.options.filter((x) => set.has(tok(id, o.sub!.id, x.id)));
        if (subs.length) parts.push(subs.map((x) => x.label).join(", "));
      }
    }
    return { id, label: s.label, details: parts.join(" · ") };
  });
}

export const subjectLabels = (tokens: string[]) => subjectIds(tokens).map((id) => getSubject(id)!.label);

/** Filtre d'un élève : matière + un choix par niveau (ex. { type: "iyoun", traite: "berakhot" }). */
export type SubjectFilter = { subject: string; sel: Record<string, string> };

/** L'enseignant correspond-il au filtre ? (aucun sous-choix coché = « pour tout ») */
export function matchesFilter(tokens: string[], f: SubjectFilter | null): boolean {
  if (!f || !f.subject) return true;
  const set = new Set(tokens);
  if (!set.has(f.subject)) return false;
  const s = getSubject(f.subject);
  if (!s) return false;
  const accepts = (dim: Dim, chosen: string | undefined) => {
    if (!chosen) return true;
    const any = dim.options.some((o) => set.has(tok(s.id, dim.id, o.id)));
    return !any || set.has(tok(s.id, dim.id, chosen));
  };
  for (const d of s.dims ?? []) {
    if (!accepts(d, f.sel[d.id])) return false;
    const parent = d.options.find((o) => o.id === f.sel[d.id]);
    if (parent?.sub && !accepts(parent.sub, f.sel[parent.sub.id])) return false;
  }
  return true;
}

/* ---------- Ancienne liste de matières (avant ce catalogue) → nouvelle ---------- */

const LEGACY: Record<string, { homme?: string; femme?: string; enfant?: string }> = {
  Guemara: { homme: "guemara" },
  Michna: { homme: "michna", enfant: "e-revision" },
  Halakha: { homme: "halakha", femme: "f-maison" },
  Paracha: { homme: "paracha", femme: "f-paracha", enfant: "e-paracha" },
  Moussar: { homme: "moussar", femme: "f-moussar" },
  Hassidout: { homme: "mahchava" },
  Emouna: { homme: "emouna", femme: "f-emouna" },
  "Pirké Avot": { homme: "moussar", femme: "f-moussar", enfant: "e-avot" },
  "Histoire juive": { homme: "histoire", femme: "f-figures" },
  Tanakh: { homme: "paracha", femme: "f-meguilot" },
  "Lecture de l'hébreu": { enfant: "e-lecture" },
  "Bar-Mitsva": { enfant: "e-paracha" },
  "Bat-Mitsva": { enfant: "e-paracha" },
  "Kodech (enfants)": { enfant: "e-revision" },
};

/** Convertit une ancienne liste (libellés) en jetons du catalogue. */
export function fromLegacy(labels: string[], gender: "homme" | "femme", kids: boolean): string[] {
  const out = new Set<string>();
  for (const l of labels) {
    if (getSubject(l) || l.includes("|")) {
      out.add(l);
      continue;
    }
    const m = LEGACY[l];
    if (!m) continue;
    const adult = m[gender];
    if (adult) out.add(adult);
    else if (kids && m.enfant) out.add(m.enfant);
  }
  return [...out];
}
