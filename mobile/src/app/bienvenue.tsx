import { type ReactNode } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Baby, HeartHandshake, Search, Zap } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Showcase from "@/components/Showcase";
import { Button, LinkText, T } from "@/components/ui";
import { C } from "@/lib/theme";

/** Accueil sans compte : comme sur le site, on peut tout regarder avant de s'inscrire. */
export default function Welcome() {
  const inset = useSafeAreaInsets();
  return (
    <ScrollView style={{ backgroundColor: C.surface }} contentContainerStyle={{ paddingBottom: inset.bottom + 32 }}>
      <StatusBar style="light" />
      <LinearGradient colors={["#3a1fb8", "#1c1840", C.ink]} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 1 }} style={{ paddingTop: inset.top + 28, paddingBottom: 24 }}>
        <View style={{ width: "100%", maxWidth: 520, alignSelf: "center", paddingHorizontal: 24, gap: 18, alignItems: "stretch" }}>
          <Image source={require("../../assets/logo-rond.png")} accessibilityLabel="e-team" style={{ width: 104, height: 104, borderRadius: 52, backgroundColor: C.white, alignSelf: "center" }} />
          <T v="title" center color={C.white} accessibilityRole="header" style={{ fontSize: 32, lineHeight: 37 }}>La Torah, avec un enseignant rien que pour toi</T>
          <T center color="rgba(255,255,255,0.86)" style={{ fontSize: 16, lineHeight: 24 }}>Choisis ta matière et ton horaire, puis étudie en vidéo. Ton premier cours est offert.</T>
          <Button label="Créer mon compte" onPress={() => router.push("/inscription")} />
          <LinkText label="J'ai déjà un compte" color={C.white} onPress={() => router.push("/connexion")} />
        </View>
      </LinearGradient>
      <View style={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, gap: 14 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Tile label="Enseignants" color={C.white} icon={<Search color={C.brand600} size={24} />} onPress={() => router.push("/decouvrir")} />
          <Tile label="SOS, un cours maintenant" color="#ffe4e6" icon={<Zap color={C.sosDark} size={24} />} onPress={() => router.push("/inscription")} />
          <Tile label="Espace Enfants" color="#fde68a" icon={<Baby color={C.ink} size={24} />} onPress={() => router.push("/enfants")} />
          <Tile label="Espace Femmes" color="#fbcfe8" icon={<HeartHandshake color={C.ink} size={24} />} onPress={() => router.push("/femmes")} />
        </View>
        <Showcase />
        <Button label="Créer mon compte" onPress={() => router.push("/inscription")} />
        <T v="small" center>Un projet de l&apos;association RESONANCE ETERNELLE</T>
      </View>
    </ScrollView>
  );
}

function Tile({ label, color, icon, onPress }: { label: string; color: string; icon: ReactNode; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [{ flexGrow: 1, flexBasis: "46%", gap: 8, borderRadius: 22, padding: 16, backgroundColor: color, borderWidth: 1, borderColor: C.line }, pressed && { opacity: 0.8 }]}>
      {icon}
      <T v="name">{label}</T>
    </Pressable>
  );
}
