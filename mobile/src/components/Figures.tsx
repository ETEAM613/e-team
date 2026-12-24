import { View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { BookOpen, HeartHandshake } from "lucide-react-native";
import { C } from "@/lib/theme";
import { T } from "./ui";

export type Figure = { v: string; l: string; big?: boolean };

const BIG = [["#6d4aff", "#3730a3"], ["#db2777", "#ea580c"]] as const;

/** Chiffres mis en valeur, comme sur le site : heures étudiées, élèves en attente de parrainage. */
export default function Figures({ figures }: { figures: Figure[] }) {
  const big = figures.filter((f) => f.big);
  return (
    <>
      {big.map((f) => {
        const people = /élève/.test(f.l) && !/%/.test(f.v);
        const Icon = people ? HeartHandshake : BookOpen;
        return (
          <LinearGradient key={f.l} colors={BIG[people ? 1 : 0]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexDirection: "row", alignItems: "center", gap: 16, borderRadius: 24, padding: 20 }}>
            <View style={{ width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.2)" }}>
              <Icon color={C.white} size={29} />
            </View>
            <View style={{ flex: 1 }}>
              <T v="title" color={C.white} style={{ fontSize: 38, lineHeight: 44 }}>{f.v}</T>
              <T v="name" color={C.white}>{f.l}</T>
            </View>
          </LinearGradient>
        );
      })}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {figures.filter((f) => !f.big).map((f, i) => (
          <LinearGradient key={f.l} colors={i % 2 ? ["#0f8a7e", "#0369a1"] : ["#fde68a", "#fdba74"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexGrow: 1, flexBasis: "46%", borderRadius: 22, padding: 16 }}>
            <T v="title" color={i % 2 ? C.white : C.ink}>{f.v}</T>
            <T v="small" color={i % 2 ? C.white : C.ink}>{f.l}</T>
          </LinearGradient>
        ))}
      </View>
    </>
  );
}
