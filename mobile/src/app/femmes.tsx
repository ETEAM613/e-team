import { ScrollView, View } from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import Hero from "@/components/Hero";
import { LiveCard, type LiveSummary } from "@/components/Lists";
import Loading from "@/components/Loading";
import TeacherCard, { type TeacherSummary } from "@/components/TeacherCard";
import { Alert, Card, Chip, T, wrap } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

type Women = { subjects: { id: string; label: string }[]; teachers: TeacherSummary[]; lives: LiveSummary[] };

/** Espace Femmes : le site ne l'envoie qu'aux comptes femme. */
export default function WomenScreen() {
  const guest = !useSession().token;
  const { data, error, reload } = useApi<Women>("femmes", { open: true });
  return (
    <ScrollView style={{ backgroundColor: C.surface }} contentContainerStyle={{ paddingBottom: 40 }}>
      <StatusBar style="light" />
      <Hero tag="Réservé aux femmes" title="Apprendre entre femmes" text="Des enseignantes qualifiées, même en journée." colors={["#c81e6a", "#a21caf"]} />
      <View style={{ marginTop: -26, paddingHorizontal: 18, gap: 14, width: "100%", maxWidth: 600, alignSelf: "center" }}>
        {!data ? (
          <Card><Loading error={error} retry={reload} /></Card>
        ) : (
          <>
            <Card style={{ gap: 12 }}>
              {error ? <Alert>{error}</Alert> : null}
              <T v="h2" accessibilityRole="header">Que veux-tu apprendre ?</T>
              <View style={wrap}>{data.subjects.map((s) => <Chip key={s.id} role="button" label={s.label} onPress={() => (guest ? router.push("/inscription") : router.navigate({ pathname: "/trouver", params: { matiere: s.id, t: Date.now() } }))} />)}</View>
            </Card>
            {data.lives.length ? <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>En direct entre femmes</T> : null}
            {data.lives.map((l) => <LiveCard key={l.id} l={l} />)}
            <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>Enseignantes</T>
            {data.teachers.map((t) => <TeacherCard key={t.slug} t={t} />)}
            {data.teachers.length ? null : (
              <Card style={{ gap: 6 }}>
                <T v="name">Les premières enseignantes arrivent bientôt</T>
                <T color={C.muted}>L&apos;équipe vérifie leurs profils. Reviens dans quelques jours.</T>
              </Card>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}
