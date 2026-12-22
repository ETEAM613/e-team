import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import * as Linking from "expo-linking";
import { useFocusEffect, useLocalSearchParams } from "expo-router";
import { CalendarDays, CircleCheck, Clock } from "lucide-react-native";
import Avatar from "@/components/Avatar";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import { Alert, Button, Card, Chip, LinkText, T } from "@/components/ui";
import { api, ApiError, SITE } from "@/lib/api";
import { cap, duration, hour, longDay } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

type Lesson = { id: string; startsAt: string; durationMin: number; subject: string | null; with: string; teacherSlug: string | null; childName: string | null; state: { key: string; label: string }; open: boolean; canCancel: boolean };

export default function LessonScreen() {
  const { id, reserve } = useLocalSearchParams<{ id: string; reserve?: string }>();
  const { token, refresh } = useSession();
  const { data: l, error, reload } = useApi<Lesson>(`cours/${encodeURIComponent(id)}`);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");

  // Le cours ouvre 10 minutes avant : on regarde de nouveau toutes les 30 secondes
  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(reload, 30_000);
      return () => clearInterval(timer);
    }, [reload]),
  );

  async function cancel() {
    setBusy(true);
    setFailed("");
    try {
      await api(`cours/${encodeURIComponent(id)}/annuler`, { token, body: {} });
      await reload();
      refresh();
      setAsking(false);
    } catch (err) {
      setFailed(err instanceof ApiError ? err.message : "Un problème est survenu. Réessaie.");
    }
    setBusy(false);
  }

  if (!l) return <View style={{ flex: 1, backgroundColor: C.surface }}><Header title="Mon cours" /><Loading error={error} retry={reload} /></View>;
  const cancelled = l.state.key === "cancelled";
  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <Header title="Mon cours" />
      <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, gap: 14 }}>
        {reserve && !cancelled ? (
          <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 18, padding: 14, backgroundColor: "#ecfdf5" }}>
            <CircleCheck color="#047857" size={24} />
            <T color="#065f46" style={{ flex: 1, fontFamily: F.semi }}>C&apos;est réservé ! Un e-mail de confirmation t&apos;est envoyé.</T>
          </View>
        ) : null}
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Avatar name={l.with} slug={l.teacherSlug} size={56} />
            <View style={{ flex: 1, gap: 4, alignItems: "flex-start" }}>
              <T v="name">{l.with}</T>
              <Chip label={l.state.label} small />
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><CalendarDays color={C.brand600} size={20} /><T style={{ flex: 1, fontFamily: F.bold }}>{cap(longDay(l.startsAt))} à {hour(l.startsAt)}</T></View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Clock color={C.brand600} size={20} /><T style={{ flex: 1 }}>{[duration(l.durationMin), l.subject, l.teacherSlug && l.childName ? `pour ${l.childName}` : null].filter(Boolean).join(" · ")}</T></View>
        </Card>
        {l.open ? <Button label="Entrer dans le cours" onPress={() => Linking.openURL(`${SITE}/cours/${l.id}`)} /> : l.canCancel ? <T center color={C.muted}>Le cours ouvre 10 minutes avant l&apos;heure.</T> : null}
        {failed ? <Alert>{failed}</Alert> : null}
        {l.canCancel ? (
          asking ? (
            <Card style={{ gap: 10 }}>
              <T v="h2">Annuler ce cours ?</T>
              <T color={C.muted}>{l.with} recevra un e-mail.</T>
              <Button label="Oui, annuler le cours" busy={busy} onPress={cancel} />
              <Button label="Non, garder mon cours" kind="soft" onPress={() => setAsking(false)} />
            </Card>
          ) : (
            <LinkText label="Annuler ce cours" color={C.sosDark} onPress={() => setAsking(true)} />
          )
        ) : null}
      </ScrollView>
    </View>
  );
}
