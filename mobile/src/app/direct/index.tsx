import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "@/components/Header";
import { LiveCard, type LiveSummary } from "@/components/Lists";
import Loading from "@/components/Loading";
import { Alert, T } from "@/components/ui";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { usePoll } from "@/lib/usePoll";

export default function Lives() {
  const inset = useSafeAreaInsets();
  const { data, error, reload } = useApi<{ lives: LiveSummary[] }>("directs", { open: true });
  usePoll(reload, 60);
  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <Header title="Cours en direct" />
      {!data ? (
        <Loading error={error} retry={reload} />
      ) : (
        <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, paddingBottom: inset.bottom + 32, gap: 14 }}>
          {error ? <Alert>{error}</Alert> : null}
          <T color={C.muted}>Des cours en groupe, gratuits et ouverts à tous.</T>
          {data.lives.map((l) => <LiveCard key={l.id} l={l} />)}
          {data.lives.length ? null : <T center style={{ paddingVertical: 40 }}>Pas de cours en direct prévu pour l&apos;instant.</T>}
        </ScrollView>
      )}
    </View>
  );
}
