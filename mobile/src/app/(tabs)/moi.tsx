import { useState } from "react";
import { ActivityIndicator, ScrollView, Switch, View } from "react-native";
import { router } from "expo-router";
import { Baby, Bell, CalendarDays, CircleQuestionMark, Clock, Handshake, FileText, GraduationCap, HandHeart, HeartHandshake, Info, LogOut, MessageCircle, Radio, Scale, ShieldCheck, Trash, User, Users } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Alert, Card, Row, T } from "@/components/ui";
import AdminCard from "@/components/AdminCard";
import { openPath } from "@/lib/links";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { usePush } from "@/lib/usePush";

const ROLE = { eleve: "Élève", parent: "Parent", enseignant: "Enseignant", admin: "Équipe e-team" };

export default function Me() {
  const { home, signOut } = useSession();
  const inset = useSafeAreaInsets();
  const [leaving, setLeaving] = useState(false);
  const color = C.brand600;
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
      <AdminCard home={home} />
      <Card style={{ paddingVertical: 2 }}>
        <Row first icon={<CalendarDays color={C.brand600} size={21} />} label="Mes cours" onPress={() => router.push("/mes-cours")} />
        <Row icon={<Handshake color={color} size={21} />} label="Trouver un binôme" onPress={() => router.push("/binome")} />
        {teacher ? (
          <>
            <Row icon={<User color={color} size={21} />} label="Ma fiche" onPress={() => router.push("/ma-fiche")} />
            <Row icon={<Clock color={color} size={21} />} label="Mes horaires" onPress={() => router.navigate("/trouver")} />
            <Row icon={<Radio color={color} size={21} />} label="Mes cours en direct" onPress={() => router.push("/mes-directs")} />
          </>
        ) : (
          <>
            {home?.user.role === "eleve" ? <Row icon={<HeartHandshake color={color} size={21} />} label="Mon engagement" onPress={() => router.push("/engagement")} /> : null}
            <Row icon={<Baby color={color} size={21} />} label="Mes enfants" onPress={() => router.push("/enfants")} />
            <Row icon={<User color={color} size={21} />} label="Mon profil" onPress={() => router.push("/profil")} />
          </>
        )}
      </Card>
      <Notifications team={home?.user.role === "admin"} />
      <Card style={{ paddingVertical: 2 }}>
        <Row first icon={<HandHeart color={color} size={21} />} label="Faire un don" onPress={() => router.push("/don")} />
      </Card>
      <Card style={{ paddingVertical: 2 }}>
        <Row first icon={<MessageCircle color={color} size={21} />} label="Nous contacter" onPress={() => router.push("/contact")} />
        <Row icon={<Info color={color} size={21} />} label="Comment ça marche" onPress={() => openPath("/comment-ca-marche")} />
        <Row icon={<CircleQuestionMark color={color} size={21} />} label="Questions fréquentes" onPress={() => openPath("/questions")} />
        <Row icon={<Users color={color} size={21} />} label="Qui sommes-nous ?" onPress={() => openPath("/a-propos")} />
        {teacher ? null : <Row icon={<GraduationCap color={color} size={21} />} label="Devenir enseignant" onPress={() => openPath("/devenir-enseignant")} />}
      </Card>
      <Card style={{ paddingVertical: 2 }}>
        <Row first icon={<FileText color={color} size={21} />} label="Conditions générales" onPress={() => openPath("/conditions")} />
        <Row icon={<ShieldCheck color={color} size={21} />} label="Confidentialité" onPress={() => openPath("/confidentialite")} />
        <Row icon={<Scale color={color} size={21} />} label="Mentions légales" onPress={() => openPath("/mentions-legales")} />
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

function Notifications({ team }: { team: boolean }) {
  const { state, busy, error, toggle } = usePush();
  if (!state || state === "unavailable") return null;
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 }}>
        <Bell color={C.brand600} size={21} />
        <T style={{ flex: 1, fontFamily: F.semi }}>Notifications</T>
        <Switch accessibilityLabel="Notifications" value={state === "on"} disabled={busy} trackColor={{ true: C.brand600, false: "#c9c3e0" }} thumbColor={C.white} onValueChange={toggle} />
      </View>
      <T v="small">{team ? "Inscriptions, messages, cours, SOS, dons : tout ce qui se passe sur e-team." : "Rappels de cours, messages et SOS."} Jamais pendant Chabbat et les fêtes.</T>
      {state === "refused" ? <T v="small">Elles sont bloquées dans les réglages de ton téléphone.</T> : null}
      {error ? <Alert>{error}</Alert> : null}
    </Card>
  );
}
