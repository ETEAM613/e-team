import { useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, Switch, View } from "react-native";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { Baby, Bell, CalendarDays, ChevronRight, Clock, HandHeart, LogOut, MessageCircle, ShieldCheck, Trash, User } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Alert, Card, T } from "@/components/ui";
import { SITE } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { usePush } from "@/lib/usePush";

const ROLE = { eleve: "Élève", parent: "Parent", enseignant: "Enseignant", admin: "Équipe e-team" };

export default function Me() {
  const { home, signOut } = useSession();
  const inset = useSafeAreaInsets();
  const [leaving, setLeaving] = useState(false);
  const site = (path: string) => () => Linking.openURL(SITE + path);
  const teacher = home?.user.role === "enseignant";
  return (
    <ScrollView style={{ backgroundColor: C.surface }} contentContainerStyle={{ padding: 18, paddingTop: inset.top + 24, paddingBottom: 40, gap: 14, width: "100%", maxWidth: 600, alignSelf: "center" }}>
      <T v="title" accessibilityRole="header">Moi</T>
      {home ? (
        <Card>
          <T v="name">{home.user.firstName} {home.user.lastName}</T>
          <T v="small">{home.user.role === "enseignant" && home.user.gender === "femme" ? "Enseignante" : ROLE[home.user.role]} · {home.user.email}</T>
        </Card>
      ) : null}
      <Card style={{ paddingVertical: 2 }}>
        <Row first icon={<CalendarDays color={C.brand600} size={21} />} label="Mes cours" onPress={() => router.push("/mes-cours")} />
        {teacher ? (
          <>
            <Row icon={<Clock color={C.brand600} size={21} />} label="Mes horaires" onPress={() => router.navigate("/trouver")} />
            <Row icon={<User color={C.brand600} size={21} />} label="Ma fiche enseignant" note="e-team.fr" onPress={site("/espace-enseignant")} />
          </>
        ) : (
          <>
            <Row icon={<Baby color={C.brand600} size={21} />} label="Mes enfants" onPress={() => router.push("/enfants")} />
            <Row icon={<User color={C.brand600} size={21} />} label="Mon profil" onPress={() => router.push("/profil")} />
          </>
        )}
        <Row icon={<HandHeart color={C.brand600} size={21} />} label="Faire un don" note="e-team.fr" onPress={site("/don")} />
      </Card>
      <Notifications />
      <Card style={{ paddingVertical: 2 }}>
        <Row first icon={<MessageCircle color={C.brand600} size={21} />} label="Nous contacter" onPress={site("/contact")} />
        <Row icon={<ShieldCheck color={C.brand600} size={21} />} label="Confidentialité" onPress={site("/confidentialite")} />
      </Card>
      <Card style={{ paddingVertical: 2 }}>
        <Row
          first
          icon={leaving ? <ActivityIndicator color={C.brand600} /> : <LogOut color={C.brand600} size={21} />}
          label="Me déconnecter"
          onPress={() => {
            if (leaving) return;
            setLeaving(true);
            signOut();
          }}
        />
        <Row icon={<Trash color={C.sosDark} size={21} />} label="Supprimer mon compte" color={C.sosDark} onPress={() => router.push("/supprimer")} />
      </Card>
    </ScrollView>
  );
}

function Notifications() {
  const { state, busy, error, toggle } = usePush();
  if (!state || state === "unavailable") return null;
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}>
        <Bell color={C.brand600} size={21} />
        <T style={{ flex: 1, fontFamily: F.semi }}>Notifications</T>
        <Switch accessibilityLabel="Notifications" value={state === "on"} disabled={busy} trackColor={{ true: C.brand600, false: "#c9c3e0" }} thumbColor={C.white} onValueChange={toggle} />
      </View>
      <T v="small">Rappels de cours, messages et SOS. Jamais pendant Chabbat et les fêtes.</T>
      {state === "refused" ? <T v="small">Elles sont bloquées dans les réglages de ton téléphone.</T> : null}
      {error ? <Alert>{error}</Alert> : null}
    </Card>
  );
}

function Row({ icon, label, note, color = C.ink, first, onPress }: { icon: ReactNode; label: string; note?: string; color?: string; first?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }}>
      <View accessible={false}>{icon}</View>
      <T color={color} style={{ flex: 1, fontFamily: F.semi }}>{label}</T>
      {note ? <T v="small">{note}</T> : null}
      <ChevronRight color={C.muted} size={19} />
    </Pressable>
  );
}
