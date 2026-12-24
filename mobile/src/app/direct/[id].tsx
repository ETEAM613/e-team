import { ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarDays, Clock, Users, Video } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "@/components/Avatar";
import Header from "@/components/Header";
import type { LiveSummary } from "@/components/Lists";
import Loading from "@/components/Loading";
import { Alert, Button, Card, LinkText, T } from "@/components/ui";
import { cap, duration, hour, longDay } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { usePoll } from "@/lib/usePoll";
import { useSend } from "@/lib/useSend";

type LivePage = LiveSummary & { description: string; teacherSlug: string | null; people: number; status: "pending" | "approved" | "rejected" | "cancelled"; isTeacher: boolean; canJoin: boolean; open: boolean; finished: boolean };

const STATUS = { pending: "En attente de validation par l'équipe.", rejected: "Proposition non retenue.", cancelled: "Ce cours est annulé." };

export default function LiveScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inset = useSafeAreaInsets();
  const { token, refresh } = useSession();
  const path = `direct/${encodeURIComponent(id)}`;
  const { data: l, error, reload } = useApi<LivePage>(path, { open: true });
  usePoll(reload, 20);
  const { send, busy, error: failed } = useSend();
  if (!l) return <View style={{ flex: 1, backgroundColor: C.surface }}><Header title="Cours en direct" /><Loading error={error} retry={reload} /></View>;

  const join = async (on: boolean) => {
    // Il faut un compte pour avoir sa place et le rappel
    if (!token) return router.push("/inscription");
    if (!(await send(`${path}/inscription`, { on }))) return;
    await reload();
    refresh();
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <Header title="Cours en direct" />
      <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, paddingBottom: inset.bottom + 32, gap: 14 }}>
        <Card style={{ gap: 14 }}>
          <T v="title" accessibilityRole="header">{l.title}</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><Avatar name={l.teacherName} slug={l.teacherSlug} /><T v="name" style={{ flex: 1 }}>{l.teacherName}</T></View>
          <View style={{ flexDirection: "row", gap: 10 }}><CalendarDays color={C.brand600} size={20} /><T style={{ flex: 1 }}>{cap(longDay(l.startsAt))} à {hour(l.startsAt)}</T></View>
          <View style={{ flexDirection: "row", gap: 10 }}><Clock color={C.brand600} size={20} /><T style={{ flex: 1 }}>{duration(l.durationMin)} · gratuit</T></View>
          <View style={{ flexDirection: "row", gap: 10 }}><Users color={C.brand600} size={20} /><T style={{ flex: 1 }}>{l.people} inscrit{l.people > 1 ? "s" : ""}</T></View>
          <T>{l.description}</T>
        </Card>
        {failed ? <Alert>{failed}</Alert> : null}
        {l.status !== "approved" ? (
          <T center>{STATUS[l.status]}</T>
        ) : l.finished ? (
          <T center color={C.muted}>Ce cours est terminé.</T>
        ) : !l.canJoin ? (
          <Button label="M'inscrire gratuitement" busy={busy} onPress={() => join(true)} />
        ) : (
          <>
            {l.open ? (
              <Button label={l.isTeacher ? "Lancer mon cours" : "Rejoindre le cours"} icon={<Video color={C.white} size={20} />} onPress={() => router.push({ pathname: "/salle/[id]", params: { id, avec: l.teacherName, direct: "1" } })} />
            ) : (
              <T center>{l.isTeacher ? "C'est ton cours." : "C'est noté, ta place est réservée !"} La salle ouvre 10 minutes avant.</T>
            )}
            {l.registered && !l.isTeacher ? <LinkText label="Me désinscrire" color={C.sosDark} onPress={() => join(false)} /> : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
