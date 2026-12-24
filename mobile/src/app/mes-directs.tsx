import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Loading from "@/components/Loading";
import Page from "@/components/Page";
import Sheet from "@/components/Sheet";
import { Alert, Button, Card, Chip, Done, Field, Pick, T } from "@/components/ui";
import { cap, duration, hour, longDay, when } from "@/lib/dates";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useSend } from "@/lib/useSend";
import { addDays, formatDay } from "@/lib/week";

type Live = { id: string; title: string; startsAt: string; durationMin: number; people: number; status: "pending" | "approved" | "rejected" | "cancelled"; note: string | null };
type MyLives = { approved: boolean; place: string; today: string; durations: number[]; lives: Live[] };

const STATUS = { pending: "En attente de validation", approved: "Publié", rejected: "Refusé", cancelled: "Annulé" };
const DAYS = 30;
/** 6 h à 23 h 30, toutes les demi-heures. */
const TIMES = Array.from({ length: 36 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

const isOver = (l: Live) => new Date(l.startsAt).getTime() + l.durationMin * 60_000 < Date.now();

/** Cours de groupe proposés par l'enseignant. */
export default function MyLivesScreen() {
  const { data, error, reload } = useApi<MyLives>("mes-directs");
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  const [cancel, setCancel] = useState<Live | null>(null);
  const { send, busy, error: failed } = useSend();
  return (
    <Page title="Mes cours en direct">
      {!data ? (
        <Loading error={error} retry={reload} />
      ) : !data.approved ? (
        <Card style={{ gap: 12 }}>
          <T v="h2">Ta fiche n&apos;est pas encore en ligne</T>
          <T color={C.muted}>Tu pourras proposer un cours en direct dès que l&apos;équipe l&apos;aura validée.</T>
          <Button label="Ouvrir ma fiche" onPress={() => router.push("/ma-fiche")} />
        </Card>
      ) : (
        <>
          <T color={C.muted}>Des cours de groupe gratuits, ouverts à tous les élèves. L&apos;équipe valide, puis le cours apparaît dans le programme.</T>
          {data.lives.map((l) => {
            const over = isOver(l);
            return (
            <Card key={l.id} style={{ gap: 8 }}>
              <T v="name">{l.title}</T>
              <T v="small">{cap(over ? `${longDay(l.startsAt)} ${hour(l.startsAt)}` : when(l.startsAt))} · {duration(l.durationMin)} · {l.people} inscrit{l.people > 1 ? "s" : ""}</T>
              <T v="label" color={l.status === "approved" ? "#047857" : l.status === "pending" ? "#92400e" : C.sosDark}>{over && l.status === "approved" ? "Terminé" : STATUS[l.status]}{l.note ? ` : ${l.note}` : ""}</T>
              {!over && (l.status === "approved" || l.status === "pending") ? (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {l.status === "approved" ? <Button small label="Ouvrir" onPress={() => router.push(`/direct/${l.id}`)} /> : null}
                  <Button small kind="soft" label="Annuler" onPress={() => setCancel(l)} />
                </View>
              ) : null}
            </Card>
            );
          })}
          <Propose d={data} reload={reload} />
        </>
      )}
      <Sheet open={!!cancel} title="Annuler ce cours ?" onClose={() => setCancel(null)}>
        <T>{cancel?.title}</T>
        {cancel?.people ? <T color={C.muted}>Les inscrits seront prévenus par e-mail.</T> : null}
        {failed ? <Alert>{failed}</Alert> : null}
        <Button
          label="Oui, annuler"
          busy={busy}
          onPress={async () => {
            if (!cancel || !(await send(`mes-directs/${cancel.id}/annuler`))) return;
            await reload();
            setCancel(null);
          }}
        />
        <Button kind="soft" label="Non" onPress={() => setCancel(null)} />
      </Sheet>
    </Page>
  );
}

const EMPTY = { title: "", description: "", date: "", time: "", duration: 45 };

function Propose({ d, reload }: { d: MyLives; reload: () => Promise<void> }) {
  const [f, setF] = useState(EMPTY);
  const [done, setDone] = useState(false);
  const { send, busy, error } = useSend();
  const set = (part: Partial<typeof EMPTY>) => {
    setDone(false);
    setF((x) => ({ ...x, ...part }));
  };
  return (
    <Card style={{ gap: 16 }}>
      <T v="h2" accessibilityRole="header">Proposer un cours</T>
      <Field label="Titre" value={f.title} onChangeText={(title) => set({ title })} maxLength={160} placeholder="La Paracha de la semaine en 30 minutes" />
      <Field label="Description" value={f.description} onChangeText={(description) => set({ description })} multiline maxLength={2000} placeholder="Ce que tu vas étudier, et pour qui" />
      <Strip label="Jour" value={f.date} onChange={(date) => set({ date })} options={Array.from({ length: DAYS }, (_, i) => addDays(d.today, i)).map((k) => ({ value: k, label: k === d.today ? "Aujourd'hui" : cap(formatDay(k, { weekday: "short", day: "numeric", month: "short" })) }))} />
      <Strip label={`Heure · ${d.place}`} value={f.time} onChange={(time) => set({ time })} options={TIMES.map((t) => ({ value: t, label: t }))} />
      <Pick label="Durée" value={f.duration} onChange={(x) => set({ duration: x })} options={d.durations.map((m) => ({ value: m, label: duration(m) }))} />
      {error ? <Alert>{error}</Alert> : null}
      {done ? <Done>Ton cours est proposé. Il sera publié dès que l&apos;équipe l&apos;aura validé.</Done> : null}
      <Button
        label="Proposer ce cours"
        busy={busy}
        onPress={async () => {
          if (!(await send("mes-directs", f))) return;
          setF(EMPTY);
          setDone(true);
          await reload();
        }}
      />
    </Card>
  );
}

/** Choix dans une longue liste, sur une seule ligne qui défile. */
function Strip({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <T v="label">{label}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" accessibilityLabel={label} contentContainerStyle={{ gap: 8 }}>
        {options.map((o) => <Chip key={o.value} role="radio" label={o.label} on={o.value === value} onPress={() => onChange(o.value)} />)}
      </ScrollView>
    </View>
  );
}
