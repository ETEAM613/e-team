import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { getCalendars } from "expo-localization";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "@/components/Avatar";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import { Alert, Button, Card, Chip, Choice, T, wrap } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { cap, dayKey, duration as durationText, hour, longDay } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { useTeacher } from "@/lib/teacher";
import { C, F } from "@/lib/theme";

const BANDS = [
  { label: "Matin", from: 6, to: 12 },
  { label: "Après-midi", from: 12, to: 18 },
  { label: "Soir", from: 18, to: 24 },
  { label: "Nuit", from: 0, to: 6 },
];
const short = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString("fr-FR", o).replace(".", "");

export default function BookScreen() {
  const { slug, enfant } = useLocalSearchParams<{ slug: string; enfant?: string }>();
  const inset = useSafeAreaInsets();
  const { token, refresh } = useSession();
  const { data, error: loadError, reload } = useTeacher(slug);
  const [minutes, setMinutes] = useState<"30" | "60">("60");
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [child, setChild] = useState<string | null>(enfant ?? null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const slots = data?.slots[minutes === "30" ? 30 : 60];
  const days = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const iso of slots ?? []) {
      const k = dayKey(iso);
      const list = map.get(k);
      if (list) list.push(iso);
      else map.set(k, [iso]);
    }
    return map;
  }, [slots]);

  if (!data) return <View style={s.page}><Header title="Réserver" /><Loading error={loadError} retry={reload} /></View>;
  const { teacher: t, who } = data;
  const selected = day && days.has(day) ? day : [...days.keys()][0];
  const times = selected ? days.get(selected)! : [];
  const chosen = start && times.includes(start) ? start : null;
  const forWho = (who.find((w) => w.id === child) ?? who[0])?.id ?? "";

  async function submit() {
    if (!chosen || busy) return;
    setBusy(true);
    setError("");
    try {
      const { id } = await api<{ id: string }>("reserver", { token, body: { teacher: slug, start: chosen, duration: Number(minutes), subject, child: forWho, tz: getCalendars()[0]?.timeZone ?? "" } });
      refresh();
      // On remplace la fiche et la réservation : « Retour » ramène à la liste, pas à une réservation déjà faite
      router.dismissAll();
      router.push({ pathname: "/cours/[id]", params: { id, reserve: "1" } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Un problème est survenu. Réessaie.");
      // L'heure n'est peut-être plus libre : on recharge les heures
      if (err instanceof ApiError && err.status === 400) {
        setStart(null);
        reload();
      }
      if (err instanceof ApiError && err.status === 401) refresh();
      setBusy(false);
    }
  }

  return (
    <View style={s.page}>
      <Header title="Réserver" />
      <ScrollView contentContainerStyle={s.wrap}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Avatar name={t.name} slug={t.slug} />
          <T v="name" style={{ flex: 1 }}>{t.name}</T>
        </Card>
        <Choice label="Durée du cours" value={minutes} onChange={setMinutes} options={[{ value: "30", label: "30 min" }, { value: "60", label: "1 heure" }]} />

        {!selected ? (
          <Card><T>Pas d&apos;heure libre pour cette durée dans les 5 prochaines semaines.</T></Card>
        ) : (
          <>
            <View style={{ gap: 8 }}>
              <T v="label">Jour</T>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Jour" contentContainerStyle={{ gap: 8, paddingRight: 18 }}>
                {[...days].map(([k, [first]]) => {
                  const on = k === selected;
                  return (
                    <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={longDay(first)} onPress={() => { setDay(k); setStart(null); }} style={[s.day, on && s.on]}>
                      <T v="small" color={on ? C.white : C.muted}>{cap(short(first, { weekday: "short" }))}</T>
                      <T v="h2" color={on ? C.white : C.ink}>{new Date(first).getDate()}</T>
                      <T v="small" color={on ? C.white : C.muted}>{short(first, { month: "short" })}</T>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {BANDS.map((b) => {
              const list = times.filter((iso) => { const h = new Date(iso).getHours(); return h >= b.from && h < b.to; });
              if (!list.length) return null;
              return (
                <View key={b.label} style={{ gap: 8 }}>
                  <T v="label">{b.label}</T>
                  <View accessibilityRole="radiogroup" accessibilityLabel={b.label} style={wrap}>
                    {list.map((iso) => <Chip key={iso} role="radio" label={hour(iso)} on={iso === chosen} onPress={() => { setStart(iso); setError(""); }} />)}
                  </View>
                </View>
              );
            })}
            <T v="small">Heures de ton téléphone. Pas de cours pendant Chabbat et les fêtes.</T>
          </>
        )}

        {who.length > 1 ? (
          <View style={{ gap: 8 }}>
            <T v="label">Pour qui ?</T>
            <View accessibilityRole="radiogroup" accessibilityLabel="Pour qui ?" style={wrap}>{who.map((w) => <Chip key={w.id} role="radio" label={w.name} on={forWho === w.id} onPress={() => setChild(w.id)} />)}</View>
          </View>
        ) : who[0]?.id ? <T>Cours pour <T style={{ fontFamily: F.bold }}>{who[0].name}</T></T> : null}
        <View style={{ gap: 8 }}>
          <T v="label">Sujet (facultatif)</T>
          <View style={wrap}>{t.subjectLabels.map((x) => <Chip key={x} label={x} on={subject === x} onPress={() => setSubject(subject === x ? "" : x)} />)}</View>
        </View>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: inset.bottom + 12 }]}>
        {error ? <Alert>{error}</Alert> : null}
        {chosen ? <T center accessibilityLiveRegion="polite">{cap(longDay(chosen))} à {hour(chosen)} · {durationText(Number(minutes))}</T> : null}
        <Button label={chosen ? "Réserver ce cours" : "Choisis une heure"} disabled={!chosen} busy={busy} onPress={submit} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.surface },
  wrap: { width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, paddingBottom: 28, gap: 18 },
  day: { minWidth: 62, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: "center" },
  on: { backgroundColor: C.brand600, borderColor: C.brand600 },
  foot: { paddingHorizontal: 18, paddingTop: 12, gap: 10, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line },
});
