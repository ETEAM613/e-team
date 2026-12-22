import { Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/lib/theme";
import { T } from "./ui";

/** Haut coloré d'un espace (Femmes, Enfants), avec le retour. */
export default function Hero({ tag, title, text, colors, ink = C.white }: { tag: string; title: string; text: string; colors: [string, string]; ink?: string }) {
  const inset = useSafeAreaInsets();
  return (
    <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: inset.top + 8, paddingBottom: 46 }}>
      <View style={{ width: "100%", maxWidth: 600, alignSelf: "center", paddingHorizontal: 18, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginLeft: -4 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.28)", alignItems: "center", justifyContent: "center" }}>
            <ChevronLeft color={ink} size={24} />
          </Pressable>
          <T v="label" color={ink}>{tag}</T>
        </View>
        <T v="title" color={ink} accessibilityRole="header">{title}</T>
        <T color={ink}>{text}</T>
      </View>
    </LinearGradient>
  );
}
