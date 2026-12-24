import { Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { ChevronRight, Shield } from "lucide-react-native";
import type { Home } from "@/lib/session";
import { C } from "@/lib/theme";
import { T } from "./ui";

/** Entrée de l'administration, visible seulement par l'équipe e-team. */
export default function AdminCard({ home }: { home: Home | null }) {
  if (home?.user.role !== "admin") return null;
  const n = home.admin ?? 0;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Administration. ${n} à traiter`} onPress={() => router.push("/admin")} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <LinearGradient colors={["#1c1840", "#4520c9"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}>
        <Shield color={C.white} size={26} />
        <View style={{ flex: 1 }}>
          <T v="name" color={C.white}>Administration</T>
          <T v="small" color="rgba(255,255,255,0.85)">{n ? `${n} à traiter` : "Tout est à jour"}</T>
        </View>
        <ChevronRight color={C.white} size={20} />
      </LinearGradient>
    </Pressable>
  );
}
