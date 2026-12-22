import { Image, ScrollView, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, LinkText, T } from "@/components/ui";
import { C } from "@/lib/theme";

export default function Welcome() {
  const inset = useSafeAreaInsets();
  return (
    <LinearGradient colors={["#3a1fb8", "#1c1840", C.ink]} start={{ x: 0, y: 0 }} end={{ x: 0.7, y: 1 }} style={{ flex: 1 }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "space-between", padding: 24, paddingTop: inset.top + 48, paddingBottom: inset.bottom + 20, gap: 36, width: "100%", maxWidth: 520, alignSelf: "center" }}>
        <View style={{ alignItems: "center", gap: 26, flex: 1, justifyContent: "center" }}>
          <Image source={require("../../assets/logo-rond.png")} accessibilityLabel="e-team" style={{ width: 148, height: 148, borderRadius: 74, backgroundColor: C.white }} />
          <View style={{ gap: 10 }}>
            <T v="title" center color={C.white} accessibilityRole="header" style={{ fontSize: 34, lineHeight: 39 }}>
              La Torah, avec un enseignant rien que pour toi
            </T>
            <T center color="rgba(255,255,255,0.86)" style={{ fontSize: 16, lineHeight: 24 }}>
              Choisis ta matière et ton horaire, puis étudie en vidéo.
            </T>
          </View>
        </View>
        <View style={{ gap: 8 }}>
          <Button label="Créer mon compte" onPress={() => router.push("/inscription")} />
          <LinkText label="J'ai déjà un compte" color={C.white} onPress={() => router.push("/connexion")} />
          <T v="small" center color="rgba(255,255,255,0.72)">Un projet de l&apos;association RESONANCE ETERNELLE</T>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}
