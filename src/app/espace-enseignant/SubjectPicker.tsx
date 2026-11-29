"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { CATALOG, teacherCatalogs, tok, type Dim, type Subject } from "@/lib/subjects";
import type { Gender } from "@/lib/data";

/**
 * Choix des matières d'un enseignant, en cascade :
 * cocher « Guemara » ouvre Iyoun / Bekiyout et la liste des traités ;
 * cocher « Halakha » ouvre les parties, puis les thèmes de chaque partie.
 * « J'enseigne aussi aux enfants » ajoute la liste des matières pour enfants.
 */
export default function SubjectPicker({ gender, initialKids, initialTokens }: { gender: Gender; initialKids: boolean; initialTokens: string[] }) {
  const [kids, setKids] = useState(initialKids);
  const [tokens, setTokens] = useState<Set<string>>(new Set(initialTokens));
  const catalogs = teacherCatalogs(gender, kids);

  const toggle = (t: string, on: boolean) =>
    setTokens((prev) => {
      const next = new Set(prev);
      if (on) next.add(t);
      else {
        next.delete(t);
        // Décocher une matière retire aussi ses sous-choix
        if (!t.includes("|")) for (const x of [...next]) if (x.startsWith(`${t}|`)) next.delete(x);
      }
      return next;
    });

  // Seuls les jetons des listes visibles sont envoyés
  const visible = new Set(catalogs.flatMap((c) => CATALOG[c].subjects.map((s) => s.id)));
  const sent = [...tokens].filter((t) => visible.has(t.split("|")[0]));

  return (
    <div className="space-y-5">
      {sent.map((t) => (
        <input key={t} type="hidden" name="subjects" value={t} />
      ))}

      <div>
        <p className="text-sm font-bold">J&apos;enseigne aussi aux enfants</p>
        <p className="mb-2 text-xs text-muted">Aux {gender === "homme" ? "garçons" : "filles"}, en plus des {gender === "homme" ? "hommes" : "femmes"}.</p>
        <div className="inline-grid grid-cols-2 gap-1 rounded-full bg-surface p-1">
          {([
            [true, "Oui"],
            [false, "Non"],
          ] as const).map(([v, l]) => (
            <label key={l} className={`cursor-pointer rounded-full px-6 py-2 text-sm font-bold transition ${kids === v ? "bg-ink text-white" : "text-muted"}`}>
              <input type="radio" name="kids" value={v ? "oui" : "non"} checked={kids === v} onChange={() => setKids(v)} className="sr-only" />
              {l}
            </label>
          ))}
        </div>
      </div>

      <div data-field="subjects" className="space-y-5">
        {catalogs.map((c) => (
          <div key={c}>
            <p className="mb-2 text-sm font-bold">{CATALOG[c].label}</p>
            <div className="space-y-2">
              {CATALOG[c].subjects.map((s) => (
                <SubjectRow key={s.id} subject={s} tokens={tokens} toggle={toggle} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SubjectRow({ subject: s, tokens, toggle }: { subject: Subject; tokens: Set<string>; toggle: (t: string, on: boolean) => void }) {
  const on = tokens.has(s.id);
  return (
    <div className={`rounded-2xl border transition ${on ? "border-brand-300 bg-brand-50/40" : "border-line bg-white"}`}>
      <label className="flex cursor-pointer items-center gap-3 px-4 py-3">
        <input type="checkbox" checked={on} onChange={(e) => toggle(s.id, e.target.checked)} className="h-4 w-4 accent-[var(--color-brand-500)]" />
        <span className="flex-1">
          <span className="font-bold">{s.label}</span>
          {s.desc && <span className="ml-2 text-sm text-muted">{s.desc}</span>}
        </span>
        {s.dims && <ChevronDown className={`h-4 w-4 text-muted transition ${on ? "rotate-180" : ""}`} />}
      </label>
      {on && s.dims && (
        <div className="space-y-4 border-t border-brand-100 px-4 py-4">
          {s.dims.map((d) => (
            <DimChecks key={d.id} subjectId={s.id} dim={d} tokens={tokens} toggle={toggle} />
          ))}
        </div>
      )}
    </div>
  );
}

function DimChecks({ subjectId, dim, tokens, toggle }: { subjectId: string; dim: Dim; tokens: Set<string>; toggle: (t: string, on: boolean) => void }) {
  const anyChecked = dim.options.some((o) => tokens.has(tok(subjectId, dim.id, o.id)));
  const many = dim.options.length > 8;
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-muted">
        {dim.label} {!anyChecked && <span className="normal-case tracking-normal text-brand-600">· rien de coché = tous</span>}
      </p>
      <div className={`mt-2 ${many ? "grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4" : "flex flex-wrap gap-2"}`}>
        {dim.options.map((o) => {
          const t = tok(subjectId, dim.id, o.id);
          const checked = tokens.has(t);
          return (
            <div key={o.id} className={o.sub && checked ? "basis-full" : ""}>
              <label
                className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-sm font-semibold transition ${
                  checked ? "border-brand-500 bg-brand-50 text-brand-700" : "border-line bg-white hover:border-brand-300"
                }`}
              >
                <input type="checkbox" checked={checked} onChange={(e) => toggle(t, e.target.checked)} className="accent-[var(--color-brand-500)]" />
                {o.label}
              </label>
              {o.sub && checked && (
                <div className="ml-6 mt-2">
                  <DimChecks subjectId={subjectId} dim={o.sub} tokens={tokens} toggle={toggle} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
