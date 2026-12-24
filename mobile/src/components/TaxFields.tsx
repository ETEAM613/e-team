import { View } from "react-native";
import { Choice, Field, Pick, T } from "./ui";

export type TaxInfo = Record<"type" | "first_name" | "last_name" | "company_name" | "legal_form" | "siren" | "address" | "address2" | "postal_code" | "city" | "country", string | null>;
export type TaxChoices = { donorTypes: { value: string; label: string }[]; legalForms: string[] };
/** Les cases portent le même nom que sur le site (« tax_… »). */
export type TaxForm = Record<string, string>;

const KEYS = ["first_name", "last_name", "company_name", "siren", "address", "address2", "postal_code", "city"] as const;

export function taxForm(t: TaxInfo | null, first = "", last = ""): TaxForm {
  const form: TaxForm = { tax_type: t?.type ?? "particulier", tax_legal_form: t?.legal_form ?? "SAS", tax_country: t?.country ?? "France" };
  for (const k of KEYS) form[`tax_${k}`] = t?.[k] ?? "";
  form.tax_first_name ||= first;
  form.tax_last_name ||= last;
  return form;
}

/** Coordonnées qui figurent sur le reçu fiscal. */
export default function TaxFields({ value, onChange, choices }: { value: TaxForm; onChange: (v: TaxForm) => void; choices: TaxChoices }) {
  const set = (k: string) => (v: string) => onChange({ ...value, [k]: v });
  const company = value.tax_type === "entreprise";
  return (
    <View style={{ gap: 14 }}>
      <Choice label="Le don est fait par" value={value.tax_type} onChange={set("tax_type")} options={choices.donorTypes} />
      <T v="small">
        {company
          ? "Réduction d'impôt de 60 % du don (article 238 bis du code général des impôts)."
          : "Réduction d'impôt sur le revenu de 66 % du don (article 200 du code général des impôts)."}
      </T>
      {company ? (
        <>
          <Field label="Raison sociale" value={value.tax_company_name} onChangeText={set("tax_company_name")} autoComplete="organization" maxLength={160} />
          <Pick label="Forme" value={value.tax_legal_form} onChange={set("tax_legal_form")} options={choices.legalForms.map((f) => ({ value: f, label: f }))} />
          <Field label="SIREN" hint="9 chiffres" value={value.tax_siren} onChangeText={set("tax_siren")} keyboardType="number-pad" maxLength={20} />
        </>
      ) : null}
      <Field label={company ? "Prénom du représentant (facultatif)" : "Prénom"} value={value.tax_first_name} onChangeText={set("tax_first_name")} autoComplete="given-name" maxLength={100} />
      <Field label={company ? "Nom du représentant (facultatif)" : "Nom"} value={value.tax_last_name} onChangeText={set("tax_last_name")} autoComplete="family-name" maxLength={100} />
      <Field label="Adresse" value={value.tax_address} onChangeText={set("tax_address")} autoComplete="address-line1" maxLength={200} placeholder="12 rue de la Paix" />
      <Field label="Complément d'adresse (facultatif)" value={value.tax_address2} onChangeText={set("tax_address2")} autoComplete="address-line2" maxLength={200} />
      <Field label="Code postal" value={value.tax_postal_code} onChangeText={set("tax_postal_code")} autoComplete="postal-code" maxLength={12} />
      <Field label="Ville" value={value.tax_city} onChangeText={set("tax_city")} maxLength={100} />
      <Field label="Pays" value={value.tax_country} onChangeText={set("tax_country")} maxLength={60} />
    </View>
  );
}
