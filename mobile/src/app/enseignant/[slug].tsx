import { ScrollView, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { BadgeCheck, GraduationCap, Languages, Video, Zap } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "@/components/Avatar";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import { Button, Card, Chip, T } from "@/components/ui";
import { openPath } from "@/lib/links";
import { when } from "@/lib/dates";
import { useTeacher, type TeacherPage } from "@/lib/teacher";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

const MODES = { video: "vidéo", whatsapp: "WhatsApp", phone: "téléphone" };

export default function TeacherScreen() {
  const { slug, enfant } = useLocalSearchParams<{ slug: string; enfant?: string }>();
  const inset = useSafeAreaInsets();
  const { data, error, reload } = useTeacher(slug);
  if (!data) return <View style={s.page}><Header title="Enseignant" /><Loading error={error} retry={reload} /></View>;
  const t = data.teacher;
  return (
    <View style={s.page}>
      <Header title={t.name} />
      <ScrollView contentContainerStyle={s.wrap}>
        <Card style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Avatar name={t.name} slug={t.slug} size={88} />
          <View style={{ flex: 1, gap: 6 }}>
            <T v="h2">{t.name}</T>
            {t.verified ? <Line icon={<BadgeCheck color={C.brand600} size={18} />} text="Profil vérifié" /> : null}
            {t.sos ? <Line icon={<Zap color={C.sosDark} size={18} />} text="Répond aux SOS" /> : null}
          </View>
        </Card>
        <Card style={{ gap: 10 }}>
          <T v="h2" accessibilityRole="header">Enseigne</T>
          {t.subjects.map((x) => (
            <View key={x.id} style={{ gap: 4, alignItems: "flex-start" }}>
              <Chip label={x.label} small />
              {x.details ? <T v="small">{x.details}</T> : null}
            </View>
          ))}
        </Card>
        <Card style={{ gap: 10 }}>
          <Line icon={<GraduationCap color={C.brand600} size={18} />} text={`Niveaux : ${t.levels.join(", ")}`} />
          <Line icon={<Languages color={C.brand600} size={18} />} text={`Parle : ${t.languages.join(", ")}`} />
          <Line icon={<Video color={C.brand600} size={18} />} text={`Cours par : ${t.callModes.map((m) => MODES[m]).join(", ")}`} />
        </Card>
        {t.bio ? (
          <Card style={{ gap: 8 }}>
            <T v="h2" accessibilityRole="header">Présentation</T>
            <T>{t.bio}</T>
          </Card>
        ) : null}
        {data.bookable && (data.who.length > 0) ? <Button label="Envoyer un message" kind="soft" onPress={() => router.push(`/ecrire/${t.slug}`)} /> : null}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: inset.bottom + 12 }]}><Foot page={data} child={enfant} /></View>
    </View>
  );
}

/** Bas de la fiche : réserver, ou pourquoi ce n'est pas possible maintenant. */
function Foot({ page, child }: { page: TeacherPage; child?: string }) {
  const { token } = useSession();
  const { block, bookable, who, slots, teacher } = page;
  if (!bookable) return <T center color={C.muted}>La réservation n&apos;est pas ouverte pour cette fiche.</T>;
  if (block) {
    return (
      <>
        <T center>{block.message}</T>
        {block.path ? <Button label="Continuer" onPress={() => openPath(block.path!)} /> : null}
      </>
    );
  }
  if (!token) return <Button label="Créer mon compte pour réserver" onPress={() => router.push("/inscription")} />;
  if (!who.length) {
    return (
      <>
        <T center>Ici, tu peux réserver pour ton enfant seulement. Ajoute-le d&apos;abord.</T>
        <Button label="Ajouter un enfant" onPress={() => router.push("/enfants")} />
      </>
    );
  }
  const first = slots[30][0];
  if (!first) return <T center color={C.muted}>Pas d&apos;heure libre dans les 5 prochaines semaines.</T>;
  return (
    <>
      <T v="small" center>Première heure libre : {when(first)}</T>
      <Button label="Réserver un cours" onPress={() => router.push({ pathname: "/reserver/[slug]", params: child ? { slug: teacher.slug, enfant: child } : { slug: teacher.slug } })} />
    </>
  );
}

function Line({ icon, text }: { icon: React.ReactNode; text: string }) {
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>{icon}<T style={{ flex: 1 }}>{text}</T></View>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.surface },
  wrap: { width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, gap: 12 },
  foot: { paddingHorizontal: 18, paddingTop: 12, gap: 8, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line },
});
