"use client";

import { CATALOG, getSubject, type SubjectAudience, type SubjectFilter } from "@/lib/subjects";
import { input } from "./ui";

/**
 * Filtres en cascade : Matière → (Guemara) type d'étude + traité ; (Michna) traité ;
 * (Halakha) partie → thème. Chaque menu n'apparaît que lorsque le précédent est choisi.
 */
export default function SubjectFilterSelect({
  catalogs,
  value,
  onChange,
}: {
  catalogs: SubjectAudience[];
  value: SubjectFilter | null;
  onChange: (f: SubjectFilter | null) => void;
}) {
  const subject = value?.subject ? getSubject(value.subject) : undefined;
  const sel = value?.sel ?? {};
  const cls = `${input} !py-2.5 font-semibold`;

  const set = (dimId: string, opt: string, clear: string[] = []) => {
    if (!value) return;
    const next = { ...sel, [dimId]: opt };
    if (!opt) delete next[dimId];
    for (const c of clear) delete next[c];
    onChange({ subject: value.subject, sel: next });
  };

  return (
    <>
      <label className="block">
        <span className="mb-1 block text-xs font-bold text-muted">Matière</span>
        <select className={cls} value={value?.subject ?? ""} onChange={(e) => onChange(e.target.value ? { subject: e.target.value, sel: {} } : null)}>
          <option value="">Toutes</option>
          {catalogs.length === 1
            ? CATALOG[catalogs[0]].subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))
            : catalogs.map((c) => (
                <optgroup key={c} label={CATALOG[c].label}>
                  {CATALOG[c].subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </optgroup>
              ))}
        </select>
      </label>

      {subject?.dims?.map((d) => {
        const parent = d.options.find((o) => o.id === sel[d.id]);
        return (
          <div key={d.id} className="contents">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-muted">{d.label}</span>
              <select className={cls} value={sel[d.id] ?? ""} onChange={(e) => set(d.id, e.target.value, d.options.flatMap((o) => (o.sub ? [o.sub.id] : [])))}>
                <option value="">Tous</option>
                {d.options.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}</option>
                ))}
              </select>
            </label>
            {parent?.sub && (
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-muted">{parent.sub.label}</span>
                <select className={cls} value={sel[parent.sub.id] ?? ""} onChange={(e) => set(parent.sub!.id, e.target.value)}>
                  <option value="">Tous</option>
                  {parent.sub.options.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        );
      })}
    </>
  );
}
