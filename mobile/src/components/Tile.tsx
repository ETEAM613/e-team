import { Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { LucideIcon } from "lucide-react-native";
import { C } from "@/lib/theme";
import { T } from "./ui";

/** Carré de couleur de l'accueil, aux couleurs du site. `dark` : texte foncé, sur une couleur claire. */
export default function Tile({ label, text, colors, dark, Icon, onPress }: { label: string; text: string; colors: [string, string]; dark?: boolean; Icon: LucideIcon; onPress: () => void }) {
  const color = dark ? C.ink : C.white;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}. ${text}`} onPress={onPress} style={({ pressed }) => [{ flexGrow: 1, flexBasis: "46%" }, pressed && { opacity: 0.85 }]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, minHeight: 138, justifyContent: "space-between", gap: 14, borderRadius: 24, padding: 16 }}>
        <View style={{ width: 46, height: 46, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.2)" }}>
          <Icon color={color} size={25} />
        </View>
        <View>
          <T v="name" color={color}>{label}</T>
          <T v="small" color={color}>{text}</T>
        </View>
      </LinearGradient>
    </Pressable>
  );
}
