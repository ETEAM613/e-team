/** Dédicace d'un don (facultative). */
export const DEDICATIONS = [
  { value: "ame", label: "Pour l'élévation de l'âme de" },
  { value: "guerison", label: "Pour la guérison de" },
  { value: "reussite", label: "Pour la réussite de" },
  { value: "honneur", label: "En l'honneur de" },
  { value: "autre", label: "Autre" },
] as const;

/** « Pour la guérison de : David ben Sarah », ou null si rien n'est écrit. */
export function dedicationText(kind: string, words: string) {
  const text = words.trim().slice(0, 300);
  if (!text) return null;
  const k = DEDICATIONS.find((d) => d.value === kind);
  return k && k.value !== "autre" ? `${k.label} : ${text}` : text;
}
