import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Linking from "expo-linking";
import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ChevronRight, Radio, Search, Zap } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Alert, Button, Card, T } from "@/components/ui";
import { SITE } from "@/lib/api";
import { duration, hour, isToday, when } from "@/lib/dates";
import { useSession, type Home } from "@/lib/session";
import { C, F } from "@/lib/theme";

export default function HomeScreen() {
  const { home, homeError: error, refresh } = useSession();
  const inset = useSafeAreaInsets();
  const [pulling, setPulling] = useState(false);
  // À chaque retour sur l'accueil
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const teacher = home?.user.role === "enseignant";
  return (
    <ScrollView
      style={{ backgroundColor: C.surface }}
      contentContainerStyle={{ paddingBottom: 40 }}
      refreshControl={
        <RefreshControl
          refreshing={pulling}
          tintColor={C.brand600}
          onRefresh={async () => {
            setPulling(true);
            await refresh();
            setPulling(false);
          }}
        />
      }
    >
      <StatusBar style="light" />
      <LinearGradient colors={["#3a1fb8", "#1c1840", C.ink]} start={{ x: 0, y: 0 }} end={{ x: 0.8, y: 1 }} style={{ paddingTop: inset.top + 18, paddingBottom: 48 }}>
        <View style={s.wrap}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <T color="rgba(255,255,255,0.86)" style={{ fontSize: 16, flex: 1 }}>{home ? `Chalom ${home.user.firstName}` : "Chalom"}</T>
            <Image source={require("../../../assets/logo-rond.png")} accessible={false} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.white }} />
          </View>
          <T v="title" color={C.white} accessibilityRole="header">{teacher ? "Ta journée d'enseignement" : "Que veux-tu étudier aujourd'hui ?"}</T>
          {teacher ? null : (
            <Pressable accessibilityRole="search" accessibilityLabel="Chercher une matière, un traité ou un enseignant" onPress={() => router.navigate("/trouver")} style={s.search}>
              <Search color={C.muted} size={20} />
              <T color={C.muted} style={{ flex: 1 }}>Matière, traité, enseignant</T>
            </Pressable>
          )}
        </View>
      </LinearGradient>

      <View style={[s.wrap, { marginTop: -28 }]}>
        {error ? (
          <Card style={{ gap: 12 }}>
            <Alert>{error}</Alert>
            <Button label="Réessayer" small onPress={refresh} />
          </Card>
        ) : null}
        {!home ? error ? null : <Card><ActivityIndicator color={C.brand600} accessibilityLabel="Chargement" /></Card> : teacher ? <TeacherHome home={home} /> : <StudentHome home={home} />}
      </View>
    </ScrollView>
  );
}

function StudentHome({ home }: { home: Home }) {
  const next = home.lessons[0];
  return (
    <>
      <Card style={{ gap: 12 }}>
        {next ? (
          <>
            <T v="label" color={C.brand700}>Prochain cours · {when(next.startsAt)}</T>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Avatar name={next.with} />
              <View style={{ flex: 1 }}>
                <T v="name">{next.with}</T>
                <T v="small">{[next.subject, duration(next.durationMin), next.childName ? `pour ${next.childName}` : null].filter(Boolean).join(" · ")}</T>
              </View>
              <Button label="Entrer" small onPress={() => Linking.openURL(`${SITE}/cours/${next.id}`)} />
            </View>
          </>
        ) : (
          <>
            <T v="h2">Réserve ton premier cours</T>
            <T color={C.muted}>Choisis un enseignant, un jour et une heure. Le cours se passe en vidéo.</T>
            <Button label="Trouver un enseignant" onPress={() => router.navigate("/trouver")} />
          </>
        )}
      </Card>

      <LinearGradient colors={[C.sos, C.orange]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.sos}>
        <View style={{ flex: 1 }}>
          <T v="name" color={C.white}>Un cours maintenant</T>
          <T v="small" color={C.white}>Sans rendez-vous, 30 min ou 1 h</T>
        </View>
        <Button label="SOS" small kind="white" icon={<Zap color={C.sosDark} fill={C.sosDark} size={16} />} onPress={() => router.navigate("/sos")} />
      </LinearGradient>

      <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>Matières</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {home.subjects.map((x) => (
          <Pressable key={x.id} accessibilityRole="button" onPress={() => router.navigate("/trouver")} style={({ pressed }) => [s.chip, pressed && { backgroundColor: C.brand50 }]}>
            <T color={C.brand700} style={{ fontFamily: F.semi }}>{x.label}</T>
          </Pressable>
        ))}
      </View>

      <Live home={home} />
    </>
  );
}

const STATUS = {
  draft: ["Termine ton profil", "Ajoute ta photo, ta présentation et tes horaires pour être mis en ligne."],
  pending: ["Profil en cours de vérification", "L'équipe e-team regarde ton profil. Tu seras prévenu par e-mail."],
  rejected: ["Ton profil est à corriger", "Regarde le message de l'équipe dans ton espace enseignant."],
} as const;

function TeacherHome({ home }: { home: Home }) {
  const status = home.teacherStatus && home.teacherStatus !== "approved" ? STATUS[home.teacherStatus] : null;
  const today = home.lessons.filter((l) => isToday(l.startsAt));
  const next = home.lessons.find((l) => !isToday(l.startsAt));
  return (
    <>
      {status ? (
        <Card style={{ gap: 10 }}>
          <T v="h2">{status[0]}</T>
          <T color={C.muted}>{status[1]}</T>
          <Button label="Ouvrir mon espace enseignant" small onPress={() => Linking.openURL(`${SITE}/espace-enseignant`)} />
        </Card>
      ) : null}
      <Card style={{ gap: 4 }}>
        <T v="h2" accessibilityRole="header">Aujourd&apos;hui</T>
        {today.length ? (
          today.map((l) => (
            <Pressable key={l.id} accessibilityRole="button" onPress={() => Linking.openURL(`${SITE}/cours/${l.id}`)} style={s.row}>
              <T v="h2" color={C.brand700} style={{ width: 62 }}>{hour(l.startsAt)}</T>
              <View style={{ flex: 1 }}>
                <T v="name">{l.with}</T>
                <T v="small">{[l.subject, duration(l.durationMin)].filter(Boolean).join(" · ")}</T>
              </View>
              <ChevronRight color={C.muted} size={20} />
            </Pressable>
          ))
        ) : (
          <T color={C.muted}>Pas de cours aujourd&apos;hui.{next ? ` Prochain cours : ${when(next.startsAt)}, avec ${next.with}.` : ""}</T>
        )}
      </Card>
      <Live home={home} />
    </>
  );
}

function Live({ home }: { home: Home }) {
  if (!home.live) return null;
  return (
    <>
      <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>En direct</T>
      <Pressable accessibilityRole="button" onPress={() => Linking.openURL(`${SITE}/cours-en-direct`)}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <View style={[s.avatar, { backgroundColor: C.brand50 }]}><Radio color={C.brand700} size={22} /></View>
          <View style={{ flex: 1 }}>
            <T v="name">{home.live.title}</T>
            <T v="small">{home.live.teacherName} · {when(home.live.startsAt)} · gratuit</T>
          </View>
          <ChevronRight color={C.muted} size={20} />
        </Card>
      </Pressable>
    </>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <View accessible={false} style={[s.avatar, { backgroundColor: C.brand600 }]}>
      <T color={C.white} style={{ fontFamily: F.bold }}>{initials}</T>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { width: "100%", maxWidth: 600, alignSelf: "center", paddingHorizontal: 18, gap: 14 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, borderRadius: 18, paddingHorizontal: 16, backgroundColor: C.white },
  sos: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 22, padding: 16 },
  chip: { minHeight: 44, justifyContent: "center", borderRadius: 22, borderWidth: 1, borderColor: "#dcd5f5", backgroundColor: C.white, paddingHorizontal: 16 },
  avatar: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60, borderTopWidth: 1, borderTopColor: C.line },
});
