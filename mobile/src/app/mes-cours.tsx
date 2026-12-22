import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "@/components/Header";
import { LessonCard, type LessonSummary } from "@/components/Lists";
import Loading from "@/components/Loading";
import { Alert, Button, Card, T } from "@/components/ui";
import { cap, hour, longDay } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { usePoll } from "@/lib/usePoll";

type Item = LessonSummary & { state: string };

export default function MyLessons() {
  const inset = useSafeAreaInsets();
  const teacher = useSession().home?.user.role === "enseignant";
  const { data, error, reload } = useApi<{ coming: Item[]; past: Item[] }>("mes-cours");
  usePoll(reload, 60);
  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <Header title="Mes cours" />
      {!data ? (
        <Loading error={error} retry={reload} />
      ) : (
        <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, paddingBottom: inset.bottom + 32, gap: 14 }}>
          {error ? <Alert>{error}</Alert> : null}
          <T v="h2" accessibilityRole="header">À venir</T>
          {data.coming.map((l) => <LessonCard key={l.id} l={l} />)}
          {data.coming.length ? null : (
            <Card style={{ gap: 12 }}>
              <T color={C.muted}>Aucun cours réservé.</T>
              {teacher ? null : <Button label="Trouver un enseignant" small onPress={() => router.navigate("/trouver")} />}
            </Card>
          )}
          {data.past.length ? <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>Les 30 derniers jours</T> : null}
          {data.past.map((l) => <LessonCard key={l.id} l={l} title={`${cap(longDay(l.startsAt))} à ${hour(l.startsAt)}`} note={l.state} />)}
        </ScrollView>
      )}
    </View>
  );
}
