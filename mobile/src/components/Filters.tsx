import { useState, type PropsWithChildren } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/lib/theme";
import Loading from "./Loading";
import { Button, Chip, LinkText, T, wrap } from "./ui";

type Option = { id: string; label: string; sub?: Dim };
type Dim = { id: string; label: string; options: Option[] };
type Pair = { value: string; label: string };
/** Envoyé par le site : ajouter une matière là-bas suffit, sans nouvelle version de l'application. */
export type FilterChoices = { catalogs: { label: string; subjects: { id: string; label: string; dims?: Dim[] }[] }[]; levels: string[]; languages: string[]; days: Pair[]; moments: Pair[] };
export type FilterValues = { subject: string; detail: Record<string, string>; level: string; language: string; days: string[]; moments: string[]; sos: boolean };

export const NO_FILTERS: FilterValues = { subject: "", detail: {}, level: "", language: "", days: [], moments: [], sos: false };
export const countFilters = (f: FilterValues) => [f.subject, f.level, f.language, f.days.length, f.moments.length, f.sos].filter(Boolean).length + Object.keys(f.detail).length;

type Props = { open: boolean; value: FilterValues; choices: FilterChoices | null; error: string; retry: () => void; onClose: () => void; onApply: (f: FilterValues) => void };

export default function Filters(p: Props) {
  return (
    <Modal visible={p.open} animationType="slide" onRequestClose={p.onClose}>
      {p.open ? <Sheet {...p} /> : null}
    </Modal>
  );
}

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

function Sheet({ value, choices, error, retry, onClose, onApply }: Props) {
  const inset = useSafeAreaInsets();
  const [f, setF] = useState(value);
  const set = (part: Partial<FilterValues>) => setF((x) => ({ ...x, ...part }));
  const subject = choices?.catalogs.flatMap((c) => c.subjects).find((x) => x.id === f.subject);

  // Un sous-choix (ex. partie de Halakha) peut en ouvrir un autre (thème) : on l'efface quand le premier change
  const pick = (d: Dim, o: Option) => {
    const detail = { ...f.detail };
    for (const x of d.options) if (x.sub) delete detail[x.sub.id];
    if (detail[d.id] === o.id) delete detail[d.id];
    else detail[d.id] = o.id;
    set({ detail });
  };
  const dim = (d: Dim) => {
    const sub = d.options.find((o) => o.id === f.detail[d.id])?.sub;
    return (
      <View key={d.id} style={{ gap: 18 }}>
        <Section title={d.label}>{d.options.map((o) => <Chip key={o.id} label={o.label} on={f.detail[d.id] === o.id} onPress={() => pick(d, o)} />)}</Section>
        {sub ? dim(sub) : null}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.surface, paddingTop: inset.top + 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 18, paddingBottom: 8 }}>
        <T v="title" accessibilityRole="header" style={{ flex: 1 }}>Filtres</T>
        <Pressable accessibilityRole="button" accessibilityLabel="Fermer les filtres" onPress={onClose} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
          <X color={C.ink} size={22} />
        </Pressable>
      </View>
      {!choices ? (
        <Loading error={error} retry={retry} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 18, gap: 22, width: "100%", maxWidth: 600, alignSelf: "center" }}>
          {choices.catalogs.map((c) => (
            <View key={c.label} style={{ gap: 22 }}>
              <Section title={c.label}>
                {c.subjects.map((x) => <Chip key={x.id} label={x.label} on={f.subject === x.id} onPress={() => set({ subject: f.subject === x.id ? "" : x.id, detail: {} })} />)}
              </Section>
              {subject && c.subjects.includes(subject) ? subject.dims?.map(dim) : null}
            </View>
          ))}
          <Section title="Jours (plusieurs choix possibles)">{choices.days.map((d) => <Chip key={d.value} label={d.label} on={f.days.includes(d.value)} onPress={() => set({ days: toggle(f.days, d.value) })} />)}</Section>
          <Section title="Horaires (plusieurs choix possibles)">{choices.moments.map((m) => <Chip key={m.value} label={m.label} on={f.moments.includes(m.value)} onPress={() => set({ moments: toggle(f.moments, m.value) })} />)}</Section>
          <Section title="Niveau">{choices.levels.map((l) => <Chip key={l} label={l} on={f.level === l} onPress={() => set({ level: f.level === l ? "" : l })} />)}</Section>
          <Section title="Langue">{choices.languages.map((l) => <Chip key={l} label={l} on={f.language === l} onPress={() => set({ language: f.language === l ? "" : l })} />)}</Section>
          <Section title="SOS"><Chip label="Répond aux SOS" on={f.sos} onPress={() => set({ sos: !f.sos })} /></Section>
        </ScrollView>
      )}
      <View style={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: inset.bottom + 12, gap: 4, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line }}>
        <Button label="Voir les enseignants" onPress={() => onApply(f)} />
        {countFilters(f) ? <LinkText label="Tout effacer" onPress={() => setF(NO_FILTERS)} /> : null}
      </View>
    </View>
  );
}

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={{ gap: 10 }}>
      <T v="h2" accessibilityRole="header">{title}</T>
      <View style={wrap}>{children}</View>
    </View>
  );
}
