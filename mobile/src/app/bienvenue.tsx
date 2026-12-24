import { Image, ScrollView, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Baby, HeartHandshake, Radio, Zap } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Showcase from "@/components/Showcase";
import Tile from "@/components/Tile";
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
          <T v="title" center color={C.white} accessibilityRole="header" style={{ fontSize: 32, lineHeight: 37 }}>Son Rav, son moment, son étude.</T>
          <T center color="rgba(255,255,255,0.86)" style={{ fontSize: 16, lineHeight: 24 }}>Étudie la Torah en direct avec un Rav ou une enseignante vérifiés. Cours particuliers en vidéo, cours en direct gratuits, SOS en 1:1 et espaces dédiés aux femmes et aux enfants.</T>
          <Button label="Créer mon compte" onPress={() => router.push("/inscription")} />
          <LinkText label="J'ai déjà un compte" color={C.white} onPress={() => router.push("/connexion")} />
        </View>
      </LinearGradient>
      <View style={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, gap: 14 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <Tile label="SOS" text="Un cours maintenant" colors={["#e11d48", "#ea580c"]} Icon={Zap} onPress={() => router.push("/inscription")} />
          <Tile label="Cours en direct" text="En groupe, gratuit" colors={["#0f8a7e", "#0369a1"]} Icon={Radio} onPress={() => router.push("/direct")} />
          <Tile label="Espace Enfants" text="Des bases solides" colors={["#fde68a", "#fdba74"]} dark Icon={Baby} onPress={() => router.push("/enfants")} />
          <Tile label="Espace Femmes" text="Réservé aux femmes" colors={["#db2777", "#a21caf"]} Icon={HeartHandshake} onPress={() => router.push("/femmes")} />
        </View>
        <Showcase />
        <Button label="Créer mon compte" onPress={() => router.push("/inscription")} />
        <T v="small" center>Un projet de l&apos;association RESONANCE ETERNELLE</T>
      </View>
    </ScrollView>
  );
}
