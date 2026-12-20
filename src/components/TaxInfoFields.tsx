"use client";

import { useState } from "react";
import { input } from "@/components/ui";
import { DONOR_TYPES, LEGAL_FORMS, type DonorType, type TaxInfo } from "@/lib/cerfa";

/** Coordonnées du reçu fiscal : particulier (article 200) ou entreprise (article 238 bis). Champs préfixés `tax_`. */
export default function TaxInfoFields({ initial, defaultName }: { initial?: TaxInfo | null; defaultName?: { first: string; last: string } }) {
  const [type, setType] = useState<DonorType>(initial?.type ?? "particulier");
  const v = (k: keyof TaxInfo) => (initial?.[k] as string | null | undefined) ?? "";

  return (
    <div className="space-y-4">
      <input type="hidden" name="tax_type" value={type} />
      <div className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1">
        {DONOR_TYPES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setType(value)}
            className={`rounded-full py-2.5 text-sm font-bold transition ${type === value ? "bg-white shadow-sm" : "text-muted"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">
        {type === "particulier"
          ? "Particulier : réduction d'impôt sur le revenu de 66 % du don (article 200 du code général des impôts)."
          : "Entreprise : réduction d'impôt de 60 % du don (article 238 bis du code général des impôts)."}
      </p>

      {type === "entreprise" && (
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <label className="block" data-field="tax_company_name">
            <span className="mb-1.5 block text-sm font-bold">Raison sociale</span>
            <input name="tax_company_name" defaultValue={v("company_name")} autoComplete="organization" className={input} />
          </label>
          <label className="block" data-field="tax_legal_form">
            <span className="mb-1.5 block text-sm font-bold">Forme</span>
            <select name="tax_legal_form" defaultValue={v("legal_form") || "SAS"} className={input}>
              {LEGAL_FORMS.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2" data-field="tax_siren">
            <span className="mb-1.5 block text-sm font-bold">SIREN (9 chiffres)</span>
            <input name="tax_siren" defaultValue={v("siren")} inputMode="numeric" className={input} />
          </label>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block" data-field="tax_first_name">
          <span className="mb-1.5 block text-sm font-bold">{type === "entreprise" ? "Prénom du représentant (facultatif)" : "Prénom"}</span>
          <input name="tax_first_name" defaultValue={v("first_name") || defaultName?.first} autoComplete="given-name" className={input} />
        </label>
        <label className="block" data-field="tax_last_name">
          <span className="mb-1.5 block text-sm font-bold">{type === "entreprise" ? "Nom du représentant (facultatif)" : "Nom"}</span>
          <input name="tax_last_name" defaultValue={v("last_name") || defaultName?.last} autoComplete="family-name" className={input} />
        </label>
      </div>
      <label className="block" data-field="tax_address">
        <span className="mb-1.5 block text-sm font-bold">Adresse</span>
        <input name="tax_address" defaultValue={v("address")} autoComplete="address-line1" placeholder="12 rue de la Paix" className={input} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold">Complément d&apos;adresse (facultatif)</span>
        <input name="tax_address2" defaultValue={v("address2")} autoComplete="address-line2" className={input} />
      </label>
      <div className="grid gap-4 sm:grid-cols-[1fr_2fr_1.3fr]">
        <label className="block" data-field="tax_postal_code">
          <span className="mb-1.5 block text-sm font-bold">Code postal</span>
          <input name="tax_postal_code" defaultValue={v("postal_code")} autoComplete="postal-code" className={input} />
        </label>
        <label className="block" data-field="tax_city">
          <span className="mb-1.5 block text-sm font-bold">Ville</span>
          <input name="tax_city" defaultValue={v("city")} autoComplete="address-level2" className={input} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold">Pays</span>
          <input name="tax_country" defaultValue={v("country") || "France"} autoComplete="country-name" className={input} />
        </label>
      </div>
    </div>
  );
}
