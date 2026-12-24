import { View } from "react-native";
import Find from "@/components/Find";
import Header from "@/components/Header";

/** Recherche d'enseignants sans compte. */
export default function Discover() {
  return (
    <View style={{ flex: 1 }}>
      <Header title="Trouver un enseignant" />
      <Find bare />
    </View>
  );
}
