import { useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { BadgeCheck, CalendarDays, Search, SlidersHorizontal, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "@/components/Avatar";
import Filters, { countFilters, NO_FILTERS, type FilterChoices, type FilterValues } from "@/components/Filters";
import Loading from "@/components/Loading";
import Soon from "@/components/Soon";
import { Alert, Button, Card, Chip, T, wrap } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

type TeacherCard = { slug: string; name: string; verified: boolean; sos: boolean; subjects: string[]; languages: string[]; excerpt: string };

export default function FindTab() {
  const teacher = useSession().home?.user.role === "enseignant";
  return teacher ? <Soon title="Agenda" path="/espace-enseignant" icon={<CalendarDays color={C.brand600} size={44} />} /> : <Find />;
}

const toQuery = (f: FilterValues, q: string) => {
  const p = {
    q,
    matiere: f.subject,
    detail: Object.entries(f.detail).map(([k, v]) => `${k}:${v}`).join(","),
    niveau: f.level,
    langue: f.language,
    jours: f.days.join(","),
    moments: f.moments.join(","),
    sos: f.sos ? "1" : "",
  };
  return Object.entries(p).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
};

function Find() {
  const inset = useSafeAreaInsets();
  const params = useLocalSearchParams<{ matiere?: string; t?: string }>();
  const [filters, setFilters] = useState<FilterValues>(NO_FILTERS);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");

  // Matière touchée sur l'accueil (« t » change à chaque fois, même pour la même matière)
  const [seen, setSeen] = useState<string | undefined>();
  if (params.t !== seen) {
    setSeen(params.t);
    if (params.matiere) {
      setFilters({ ...NO_FILTERS, subject: params.matiere });
      setText("");
      setQ("");
    }
  }

  // On cherche quand la personne s'arrête d'écrire
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 350);
    return () => clearTimeout(timer);
  }, [text]);

  const choices = useApi<FilterChoices>("filtres");
  const query = toQuery(filters, q);
  const { data, error, loading, reload } = useApi<{ teachers: TeacherCard[] }>(query ? `enseignants?${query}` : "enseignants");
  const count = countFilters(filters);
  const subject = choices.data?.catalogs.flatMap((c) => c.subjects).find((x) => x.id === filters.subject);
  const n = data?.teachers.length ?? 0;
  const clear = () => {
    setFilters(NO_FILTERS);
    setText("");
    setQ("");
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <View style={[s.wrap, { paddingTop: inset.top + 16, paddingBottom: 12 }]}>
        <T v="title" accessibilityRole="header">Trouver un enseignant</T>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View style={s.search}>
            <Search color={C.muted} size={20} />
            <TextInput accessibilityLabel="Chercher une matière, un traité ou un enseignant" placeholder="Matière, traité, enseignant" placeholderTextColor={C.muted} value={text} onChangeText={setText} returnKeyType="search" autoCorrect={false} maxFontSizeMultiplier={1.4} style={s.input} />
            {text ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Effacer la recherche" hitSlop={12} onPress={() => setText("")}>
                <X color={C.muted} size={20} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={count ? `Filtres, ${count} choisi${count > 1 ? "s" : ""}` : "Filtres"}
            onPress={() => {
              if (!choices.data) choices.reload();
              setOpen(true);
            }}
            style={[s.filter, count > 0 && { backgroundColor: C.brand600, borderColor: C.brand600 }]}
          >
            <SlidersHorizontal color={count ? C.white : C.ink} size={20} />
            {count ? <T color={C.white} style={{ fontFamily: F.bold }}>{count}</T> : null}
          </Pressable>
        </View>
        {subject ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Retirer la matière ${subject.label}`} onPress={() => setFilters((f) => ({ ...f, subject: "", detail: {} }))} style={s.active}>
            <T color={C.white} style={{ fontFamily: F.semi }}>{subject.label}</T>
            <X color={C.white} size={17} />
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={data?.teachers ?? []}
        keyExtractor={(t) => t.slug}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[s.wrap, { paddingBottom: 32 }]}
        style={{ opacity: loading && data ? 0.55 : 1 }}
        ListHeaderComponent={
          data ? (
            <View style={{ gap: 10 }}>
              {error ? <Alert>{error}</Alert> : null}
              {n ? <T v="small" accessibilityLiveRegion="polite">{n} enseignant{n > 1 ? "s" : ""}</T> : null}
            </View>
          ) : undefined
        }
        renderItem={({ item: t }) => (
          <Pressable accessibilityRole="button" accessibilityLabel={`${t.name}, ${t.subjects.join(", ")}. Voir la fiche`} onPress={() => router.push(`/enseignant/${t.slug}`)} style={({ pressed }) => pressed && { opacity: 0.8 }}>
            <Card style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Avatar name={t.name} slug={t.slug} size={56} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <T v="name" style={{ flexShrink: 1 }}>{t.name}</T>
                    {t.verified ? <BadgeCheck color={C.brand600} size={17} /> : null}
                  </View>
                  <T v="small">{t.languages.join(", ")}{t.sos ? " · Répond aux SOS" : ""}</T>
                </View>
              </View>
              <View style={wrap}>{t.subjects.slice(0, 4).map((x) => <Chip key={x} label={x} small />)}{t.subjects.length > 4 ? <Chip label={`+ ${t.subjects.length - 4}`} small /> : null}</View>
              {t.excerpt ? <T color={C.muted}>{t.excerpt}</T> : null}
            </Card>
          </Pressable>
        )}
        ListEmptyComponent={
          !data ? (
            <Loading error={error} retry={reload} />
          ) : loading ? undefined : (
            <Card style={{ gap: 12 }}>
              <T v="h2">{count || q ? "Personne ne correspond pour l'instant" : "Les enseignants arrivent bientôt"}</T>
              <T color={C.muted}>{count || q ? "Essaie avec moins de filtres, ou un autre mot." : "Reviens dans quelques jours."}</T>
              {count || q ? <Button label="Tout effacer" small kind="soft" onPress={clear} /> : null}
            </Card>
          )
        }
      />
      <Filters open={open} value={filters} choices={choices.data} error={choices.error} retry={choices.reload} onClose={() => setOpen(false)} onApply={(f) => { setFilters(f); setOpen(false); }} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: "100%", maxWidth: 600, alignSelf: "center", paddingHorizontal: 18, gap: 12 },
  search: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, borderRadius: 18, paddingHorizontal: 14, backgroundColor: C.white, borderWidth: 1, borderColor: C.line },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontFamily: F.medium, fontSize: 16, color: C.ink },
  filter: { minWidth: 50, minHeight: 50, paddingHorizontal: 13, flexDirection: "row", gap: 6, borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: "center", justifyContent: "center" },
  active: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, borderRadius: 22, paddingHorizontal: 16, alignSelf: "flex-start", backgroundColor: C.brand600 },
});
