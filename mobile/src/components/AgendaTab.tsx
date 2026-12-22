import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import * as Linking from "expo-linking";
import { router, useFocusEffect } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SITE } from "@/lib/api";
import { cap, duration } from "@/lib/dates";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useSend } from "@/lib/useSend";
import { addDays, BANDS, formatDay, hh, hoursOfBand, NIGHT, toggleHour, weekdayOf, weekHours, type Agenda } from "@/lib/week";
import Loading from "./Loading";
import { Alert, Button, Card, Chip, LinkText, T, wrap } from "./ui";

const DAYS = 35;
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Agenda de l'enseignant : ses cours jour par jour, et ses heures ouvertes aux élèves. */
export default function AgendaTab() {
  const inset = useSafeAreaInsets();
  const { data, error, reload } = useApi<Agenda>("agenda");
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  const [picked, setPicked] = useState("");
  // Jours changés, pas encore enregistrés (null = revenir à la semaine type)
  const [changes, setChanges] = useState<Record<string, number[] | null>>({});
  const [night, setNight] = useState(false);
  const { send, busy, error: failed } = useSend();

  const top = <T v="title" accessibilityRole="header">Agenda</T>;
  const page = { paddingTop: inset.top + 16, paddingHorizontal: 18, gap: 14, width: "100%", maxWidth: 600, alignSelf: "center" } as const;
  if (!data) return <View style={{ flex: 1, backgroundColor: C.surface }}><View style={page}>{top}</View><Loading error={error} retry={reload} /></View>;
  if (!data.profile)
    return (
      <View style={{ flex: 1, backgroundColor: C.surface }}>
        <View style={page}>
          {top}
          <Card style={{ gap: 12 }}>
            <T v="h2">Remplis d&apos;abord ton profil</T>
            <T color={C.muted}>Ta photo, ta présentation et tes matières. Ensuite, tu choisiras tes heures ici.</T>
            <Button label="Remplir mon profil" onPress={() => Linking.openURL(`${SITE}/espace-enseignant#profil`)} />
          </Card>
        </View>
      </View>
    );

  const { today, week, overrides, booked, holy, lessons } = data;
  const last = addDays(today, DAYS - 1);
  const day = picked >= today && picked <= last ? picked : today;
  const usual = weekHours(week, weekdayOf(day));
  const changed = day in changes ? changes[day] : (overrides[day] ?? null);
  const hours = changed ?? usual;
  const setHours = (v: number[] | null) =>
    setChanges((all) => {
      const next = v && same(v, usual) ? null : v;
      const saved = overrides[day] ?? null;
      const { [day]: _, ...rest } = all;
      return (next === null ? saved === null : saved !== null && same(next, saved)) ? rest : { ...rest, [day]: next };
    });
  const count = Object.keys(changes).length;
  const list = lessons.filter((l) => l.day === day);
  const free = (h: number) => !holy[`${day}-${h}`] && !booked[`${day}-${h}`];
  const bands = BANDS.filter((b) => b !== NIGHT || night || hours.some((h) => h < NIGHT.to));
  const rest = [...new Set(Array.from({ length: 24 }, (_, h) => holy[`${day}-${h}`]).filter(Boolean))];

  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 32, gap: 14 }}>
        <View style={page}>
          {top}
          {error ? <Alert>{error}</Alert> : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel="Jour" contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
          {Array.from({ length: DAYS }, (_, i) => addDays(today, i)).map((d) => {
            const on = d === day;
            const n = lessons.filter((l) => l.day === d).length;
            return (
              <Pressable key={d} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${formatDay(d, { weekday: "long", day: "numeric", month: "long" })}${n ? `, ${n} cours` : ""}`} onPress={() => setPicked(d)} style={[s.day, on && s.on]}>
                <T v="small" color={on ? C.white : C.muted}>{cap(formatDay(d, { weekday: "short" }).replace(".", ""))}</T>
                <T v="h2" color={on ? C.white : C.ink}>{Number(d.slice(8))}</T>
                <T v="small" color={on ? C.white : C.muted}>{formatDay(d, { month: "short" }).replace(".", "")}</T>
                <View style={{ width: 7, height: 7, borderRadius: 4, marginTop: 3, backgroundColor: n ? (on ? C.white : C.brand600) : "transparent" }} />
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={[page, { paddingTop: 0 }]}>
          <Card style={{ gap: 4 }}>
            <T v="h2" accessibilityRole="header">{day === today ? "Aujourd'hui" : cap(formatDay(day, { weekday: "long", day: "numeric", month: "long" }))}</T>
            {list.map((l) => (
              <Pressable key={l.id} accessibilityRole="button" onPress={() => router.push(`/cours/${l.id}`)} style={s.row}>
                <T v="h2" color={C.brand700} style={{ width: 62 }}>{l.time}</T>
                <View style={{ flex: 1 }}>
                  <T v="name">{l.with}</T>
                  <T v="small">{[l.subject, duration(l.durationMin)].filter(Boolean).join(" · ")}</T>
                </View>
                <ChevronRight color={C.muted} size={20} />
              </Pressable>
            ))}
            {list.length ? null : <T color={C.muted}>Pas de cours ce jour-là.</T>}
          </Card>

          <Card style={{ gap: 14 }}>
            <View style={{ gap: 4 }}>
              <T v="h2" accessibilityRole="header">Mes heures ouvertes</T>
              <T v="small">{changed ? (hours.length ? "Ce jour est différent de ta semaine type." : "Journée bloquée.") : "Comme ta semaine type."} Heures : {data.place}.</T>
            </View>
            {bands.map((b) => {
              const open = hoursOfBand(b).filter(free);
              return open.length ? (
                <View key={b.label} style={{ gap: 8 }}>
                  <T v="label">{b.label}</T>
                  <View style={wrap}>{open.map((h) => <Chip key={h} label={hh(h)} on={hours.includes(h)} onPress={() => setHours(toggleHour(hours, h))} />)}</View>
                </View>
              ) : null;
            })}
            {rest.length ? <T v="small">{rest.join(" et ")} : les heures concernées sont bloquées automatiquement.</T> : null}
            {bands.includes(NIGHT) ? null : <LinkText label="Afficher la nuit" onPress={() => setNight(true)} />}
            {hours.length ? <Button small kind="soft" label="Bloquer cette journée" onPress={() => setHours([])} /> : null}
            {changed ? <Button small kind="soft" label="Remettre ma semaine type" onPress={() => setHours(null)} /> : null}
            {list.length && !hours.length ? <T v="small">Les cours déjà réservés restent prévus. Pour en annuler un, ouvre-le.</T> : null}
          </Card>
          <Button label="Changer ma semaine type" kind="soft" onPress={() => router.push("/horaires")} />
        </View>
      </ScrollView>
      {count ? (
        <View style={s.foot}>
          {failed ? <Alert>{failed}</Alert> : null}
          <Button
            label={`Enregistrer (${count} jour${count > 1 ? "s" : ""})`}
            busy={busy}
            onPress={async () => {
              if (!(await send("agenda/jours", { days: changes }))) return;
              await reload();
              setChanges({});
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  day: { minWidth: 62, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 18, borderWidth: 1, borderColor: C.line, backgroundColor: C.white, alignItems: "center" },
  on: { backgroundColor: C.brand600, borderColor: C.brand600 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60, borderTopWidth: 1, borderTopColor: C.line },
  foot: { paddingHorizontal: 18, paddingVertical: 12, gap: 10, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line },
});
