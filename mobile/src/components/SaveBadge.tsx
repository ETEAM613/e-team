import { View } from "react-native";
import { CircleAlert, CircleCheck } from "lucide-react-native";
import type { SaveState } from "@/lib/useAutoSave";
import { T } from "./ui";

/** Dit où en est l'enregistrement automatique. */
export default function SaveBadge({ state, idle }: { state: SaveState; idle: string }) {
  const error = state.kind === "error";
  const color = error ? "#92400e" : "#047857";
  const Icon = error ? CircleAlert : CircleCheck;
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: error ? "#fffbeb" : "#ecfdf5" }}>
      <Icon color={color} size={18} />
      <T v="small" color={color} style={{ flex: 1 }}>{state.kind === "saving" ? "Enregistrement…" : state.kind === "error" ? `Pas encore enregistré. ${state.message}` : state.kind === "saved" ? "Enregistré" : idle}</T>
    </View>
  );
}
