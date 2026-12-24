import { useState } from "react";
import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import SaveBadge from "@/components/SaveBadge";
import { Alert, Button, Card, Chip, LinkText, T, wrap } from "@/components/ui";
import { C } from "@/lib/theme";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { useApi } from "@/lib/useApi";
import { useAutoSave } from "@/lib/useAutoSave";
import { useSend } from "@/lib/useSend";
import { BANDS, hh, hoursOfBand, NIGHT, toggleHour, WEEKDAYS, weekHours, type Agenda } from "@/lib/week";

/** Semaine type de l'enseignant : elle se répète toute seule chaque semaine. */
export default function WeekScreen() {
  const { data, error, reload } = useApi<Agenda>("agenda");
  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <Header title="Ma semaine type" />
      {data?.profile ? <Week initial={data.week} place={data.place} /> : <Loading error={error} retry={reload} />}
    </View>
  );
}

function Week({ initial, place }: { initial: string[]; place: string }) {
  const inset = useSafeAreaInsets();
  const [days, setDays] = useState(() => WEEKDAYS.map((_, w) => weekHours(initial, w)));
  const [day, setDay] = useState(0);
  const [night, setNight] = useState(false);
  const { send, busy, error } = useSend();
  const { token } = useSession();
  const slots = days.flatMap((x, w) => x.map((h) => `${w}-${h}`));
  // Chaque appui s'enregistre tout seul
  const auto = useAutoSave(() => api("agenda/semaine", { token, body: { slots } }));
  const change = (to: (all: number[][]) => number[][]) => {
    setDays(to);
    auto.changed();
  };
  const hours = days[day];
  const set = (v: number[]) => change((all) => all.map((x, w) => (w === day ? v : x)));
  const total = days.reduce((n, x) => n + x.length, 0);
  const bands = BANDS.filter((b) => b !== NIGHT || night || hours.some((h) => h < NIGHT.to));
  return (
    <>
      <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, gap: 16 }}>
        <T color={C.muted}>Choisis tes heures une fois : elles se répètent chaque semaine. Heures : {place}.</T>
        <View accessibilityRole="radiogroup" accessibilityLabel="Jour" style={wrap}>
          {WEEKDAYS.map((d, w) => <Chip key={d} role="radio" label={days[w].length ? `${d} · ${days[w].length} h` : d} on={w === day} onPress={() => setDay(w)} />)}
        </View>
        <Card style={{ gap: 16 }}>
          <T v="h2" accessibilityRole="header">{WEEKDAYS[day]}</T>
          {day >= 5 ? <T v="small">Les heures de Chabbat sont bloquées automatiquement.</T> : null}
          {bands.map((b) => {
            const list = hoursOfBand(b);
            const all = list.every((h) => hours.includes(h));
            return (
              <View key={b.label} style={{ gap: 8 }}>
                <T v="label">{b.label}</T>
                <View style={wrap}>
                  <Chip label={all ? "Tout enlever" : "Tout"} role="button" onPress={() => set(all ? hours.filter((h) => !list.includes(h)) : [...new Set([...hours, ...list])].sort((x, y) => x - y))} />
                  {list.map((h) => <Chip key={h} label={hh(h)} on={hours.includes(h)} onPress={() => set(toggleHour(hours, h))} />)}
                </View>
              </View>
            );
          })}
          {bands.includes(NIGHT) ? null : <LinkText label="Afficher la nuit" onPress={() => setNight(true)} />}
          {hours.length && day < 5 ? <Button small kind="soft" label="Mettre ces heures du dimanche au jeudi" onPress={() => change((all) => all.map((x, w) => (w < 5 ? hours : x)))} /> : null}
        </Card>
      </ScrollView>
      <View style={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: inset.bottom + 12, gap: 10, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line }}>
        {error ? <Alert>{error}</Alert> : <SaveBadge state={auto.state} idle="Tout s'enregistre tout seul." />}
        <Button
          label={`Enregistrer · ${total} h par semaine`}
          busy={busy}
          onPress={async () => {
            await auto.settle();
            if (await send("agenda/semaine", { slots })) router.back();
          }}
        />
      </View>
    </>
  );
}
