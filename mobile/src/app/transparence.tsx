import { View } from "react-native";
import { router } from "expo-router";
import Loading from "@/components/Loading";
import Page from "@/components/Page";
import { Button, Card, T } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

type Month = { label: string; collected: number; distributed: number; collectedText: string; distributedText: string };
type Figures = { collected: string; distributed: string; students: number; lessons: number; donors: number; hour: string; left: string; leftHours: number; months: Month[] };

const HEIGHT = 120;
const GIVEN = "#0f766e";

/** Chiffres publics : dons reçus et cours financés. */
export default function Transparency() {
  const { token } = useSession();
  const { data, error, reload } = useApi<Figures>("transparence", { open: true });
  return (
    <Page title="Où vont les dons">
      {data ? (
        <>
          <T color={C.muted}>Les dons financent l&apos;étude des élèves parrainés. Chiffres réels, mis à jour à chaque don et à chaque cours financé.</T>
          <Card style={{ gap: 14 }}>
            <Line label="Dons reçus" value={data.collected} />
            <Line label="Donnés aux cours" value={data.distributed} />
            <Line label="Encore disponibles" value={data.left} note={`environ ${data.leftHours} h d'étude à offrir`} />
          </Card>
          <Card style={{ gap: 14 }}>
            <Line label="Élèves parrainés" value={String(data.students)} />
            <Line label="Cours financés" value={String(data.lessons)} />
            <Line label="Donateurs" value={String(data.donors)} />
            <Line label="Une heure d'étude" value={data.hour} />
          </Card>
          <Chart months={data.months} />
          <T v="small">Les dons en dollars ou en shekels sont comptés en équivalent euros.</T>
          {token ? <Button label="Faire un don" onPress={() => router.push("/don")} /> : null}
        </>
      ) : (
        <Loading error={error} retry={reload} />
      )}
    </Page>
  );
}

function Line({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
      <View style={{ flex: 1 }}>
        <T>{label}</T>
        {note ? <T v="small">{note}</T> : null}
      </View>
      <T v="h2" color={C.brand700}>{value}</T>
    </View>
  );
}

function Chart({ months }: { months: Month[] }) {
  const max = Math.max(...months.flatMap((m) => [m.collected, m.distributed]));
  if (!max) return null;
  return (
    <Card style={{ gap: 14 }}>
      <T v="h2" accessibilityRole="header">6 derniers mois</T>
      <View style={{ flexDirection: "row", gap: 16 }}>
        <Key color={C.brand600} label="Reçu" />
        <Key color={GIVEN} label="Donné" />
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {months.map((m) => (
          <View key={m.label} accessible accessibilityLabel={`${m.label} : ${m.collectedText} reçus, ${m.distributedText} donnés`} style={{ flex: 1, alignItems: "center", gap: 6 }}>
            <View style={{ height: HEIGHT, flexDirection: "row", alignItems: "flex-end", gap: 3, borderBottomWidth: 1, borderBottomColor: C.line, alignSelf: "stretch", justifyContent: "center" }}>
              {[[m.collected, C.brand600] as const, [m.distributed, GIVEN] as const].map(([v, color]) => (
                <View key={color} style={{ width: 12, height: v ? Math.max(3, (v / max) * HEIGHT) : 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: color }} />
              ))}
            </View>
            <T v="small" maxFontSizeMultiplier={1.2} numberOfLines={1}>{m.label}</T>
          </View>
        ))}
      </View>
    </Card>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: color }} />
      <T v="small">{label}</T>
    </View>
  );
}
