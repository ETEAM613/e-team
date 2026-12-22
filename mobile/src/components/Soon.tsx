import { type ReactNode } from "react";
import { View } from "react-native";
import * as Linking from "expo-linking";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SITE } from "@/lib/api";
import { C } from "@/lib/theme";
import { Button, T } from "./ui";

/** Écran pas encore construit : renvoie vers la même page du site. À supprimer avant la publication. */
export default function Soon({ title, icon, path }: { title: string; icon: ReactNode; path: string }) {
  const inset = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.surface, paddingTop: inset.top + 24, paddingHorizontal: 20, gap: 14 }}>
      <T v="title" accessibilityRole="header">{title}</T>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, paddingBottom: 60 }}>
        {icon}
        <T center color={C.muted}>Cet écran arrive à la prochaine étape.</T>
        <Button label="Ouvrir sur le site" kind="soft" onPress={() => Linking.openURL(SITE + path)} />
      </View>
    </View>
  );
}
