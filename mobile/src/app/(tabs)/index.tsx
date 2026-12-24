import { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Baby, ChevronRight, Compass, HeartHandshake, Radio, Search, Zap } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "@/components/Avatar";
import { LiveCard } from "@/components/Lists";
import Showcase from "@/components/Showcase";
import TeacherCard from "@/components/TeacherCard";
import Tile from "@/components/Tile";
import { Alert, Button, Card, Chip, LinkText, T } from "@/components/ui";
import { duration, hour, isToday, when } from "@/lib/dates";
import { openPath } from "@/lib/links";
import { useSession, type Home } from "@/lib/session";
import { C } from "@/lib/theme";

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
      {home.todo ? (
        <Card style={{ gap: 12 }}>
          <T v="h2">Pour réserver ton prochain cours</T>
          <T>{home.todo.message}</T>
          {home.todo.path ? <Button label="Continuer" onPress={() => openPath(home.todo!.path!)} /> : null}
        </Card>
      ) : null}
      <Card style={{ gap: 12 }}>
        {next ? (
          <>
            <T v="label" color={C.brand700}>Prochain cours · {when(next.startsAt)}</T>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <Avatar name={next.with} slug={next.teacherSlug} />
              <View style={{ flex: 1 }}>
                <T v="name">{next.with}</T>
                <T v="small">{[next.subject, duration(next.durationMin), next.childName ? `pour ${next.childName}` : null].filter(Boolean).join(" · ")}</T>
              </View>
              <Button label="Voir" small onPress={() => router.push(`/cours/${next.id}`)} />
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

      <LinearGradient colors={["#0f8a7e", "#0369a1"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={s.sos}>
        <View style={{ flex: 1 }}>
          <T v="name" color={C.white}>Cours en direct</T>
          <T v="small" color={C.white}>En groupe, 100 % gratuit</T>
        </View>
        <Button label="Voir" small kind="soft" icon={<Radio color={C.ink} size={16} />} onPress={() => router.push("/direct")} />
      </LinearGradient>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Tile label="Espace Enfants" text="Des bases solides" colors={["#fde68a", "#fdba74"]} dark Icon={Baby} onPress={() => router.push("/enfants")} />
        {home.user.gender === "femme" ? (
          <Tile label="Espace Femmes" text="Réservé aux femmes" colors={["#db2777", "#a21caf"]} Icon={HeartHandshake} onPress={() => router.push("/femmes")} />
        ) : (
          <Tile label="Tous nos Rabbanim" text="Par matière et par horaire" colors={["#5a33f0", "#3730a3"]} Icon={Compass} onPress={() => router.navigate("/trouver")} />
        )}
      </View>

      <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>Matières</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {home.subjects.map((x) => (
          <Chip key={x.id} label={x.label} role="button" onPress={() => router.navigate({ pathname: "/trouver", params: { matiere: x.id, t: Date.now() } })} />
        ))}
      </View>

      <Live home={home} />

      {home.teachers.length ? (
        <>
          <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>Des enseignants pour toi</T>
          {home.teachers.map((t) => <TeacherCard key={t.slug} t={t} />)}
          <LinkText label="Tous les enseignants" onPress={() => router.navigate("/trouver")} />
        </>
      ) : null}
      <Showcase />
    </>
  );
}

const STATUS = {
  draft: ["Termine ton profil", "Ajoute ta photo, ta présentation et tes horaires pour être mis en ligne. Tout s'enregistre tout seul : tu peux finir plus tard."],
  pending: ["Profil en cours de vérification", "L'équipe e-team regarde ton profil. Tu seras prévenu par e-mail."],
  rejected: ["Ton profil est à corriger", "Regarde le message de l'équipe dans ta fiche."],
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
          <Button label="Ouvrir ma fiche" small onPress={() => router.push("/ma-fiche")} />
        </Card>
      ) : null}
      <Card style={{ gap: 4 }}>
        <T v="h2" accessibilityRole="header">Aujourd&apos;hui</T>
        {today.length ? (
          today.map((l) => (
            <Pressable key={l.id} accessibilityRole="button" onPress={() => router.push(`/cours/${l.id}`)} style={s.row}>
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
      <Showcase />
    </>
  );
}

function Live({ home }: { home: Home }) {
  if (!home.live) return null;
  return (
    <>
      <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>En direct</T>
      <LiveCard l={home.live} />
      <LinkText label="Tous les cours en direct" onPress={() => router.push("/direct")} />
    </>
  );
}

const s = StyleSheet.create({
  wrap: { width: "100%", maxWidth: 600, alignSelf: "center", paddingHorizontal: 18, gap: 14 },
  search: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, borderRadius: 18, paddingHorizontal: 16, backgroundColor: C.white },
  sos: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 22, padding: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60, borderTopWidth: 1, borderTopColor: C.line },
});
