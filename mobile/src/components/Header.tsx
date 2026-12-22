import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/lib/theme";
import { T } from "./ui";

/** Haut d'un écran ouvert par-dessus les onglets : retour + titre. */
export default function Header({ title, left, action }: { title: string; left?: ReactNode; action?: ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: inset.top + 8, paddingBottom: 8, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: C.surface }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
        <ChevronLeft color={C.ink} size={24} />
      </Pressable>
      {left}
      <T v="h2" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>{title}</T>
      {action}
    </View>
  );
}
