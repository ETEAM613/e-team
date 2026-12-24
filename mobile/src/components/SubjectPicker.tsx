import { View } from "react-native";
import { C } from "@/lib/theme";
import { Card, Chip, T, Tick, wrap } from "./ui";

type Dim = { id: string; label: string; options: { id: string; label: string; sub?: Dim }[] };
export type Catalog = { id: string; label: string; subjects: { id: string; label: string; desc?: string; dims?: Dim[] }[] };

/** Matières de l'enseignant : cocher une matière ouvre ses précisions. Rien de coché dans une précision = tout. */
export default function SubjectPicker({ catalogs, value, onChange }: { catalogs: Catalog[]; value: string[]; onChange: (v: string[]) => void }) {
  const toggle = (t: string) =>
    // Décocher une matière retire aussi ses précisions
    onChange(value.includes(t) ? value.filter((x) => x !== t && (t.includes("|") || !x.startsWith(`${t}|`))) : [...value, t]);
  return (
    <View style={{ gap: 12 }}>
      {catalogs.map((c) => (
        <View key={c.id} style={{ gap: 8 }}>
          <T v="label">{c.label}</T>
          {c.subjects.map((s) => {
            const on = value.includes(s.id);
            return (
              <Card key={s.id} style={{ paddingVertical: 8, gap: 12, borderColor: on ? C.brand600 : C.line }}>
                <Tick label={s.label} on={on} onChange={() => toggle(s.id)} />
                {on ? s.dims?.map((d) => <Details key={d.id} subject={s.id} dim={d} value={value} toggle={toggle} />) : null}
              </Card>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function Details({ subject, dim, value, toggle }: { subject: string; dim: Dim; value: string[]; toggle: (t: string) => void }) {
  const token = (id: string) => `${subject}|${dim.id}:${id}`;
  const any = dim.options.some((o) => value.includes(token(o.id)));
  return (
    <View style={{ gap: 8, paddingBottom: 8 }}>
      <T v="small">{dim.label}{any ? "" : " (rien de coché = tous)"}</T>
      <View style={wrap}>{dim.options.map((o) => <Chip key={o.id} label={o.label} on={value.includes(token(o.id))} onPress={() => toggle(token(o.id))} />)}</View>
      {dim.options.map((o) => (o.sub && value.includes(token(o.id)) ? <Details key={o.id} subject={subject} dim={{ ...o.sub, label: `${o.label} : ${o.sub.label}` }} value={value} toggle={toggle} /> : null))}
    </View>
  );
}
