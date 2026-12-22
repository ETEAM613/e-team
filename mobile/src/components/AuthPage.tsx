import { type PropsWithChildren } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/lib/theme";
import { T } from "./ui";

/** Cadre commun : connexion, inscription, mot de passe oublié. */
export default function AuthPage({ title, intro, children }: PropsWithChildren<{ title: string; intro?: string }>) {
  const inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.surface }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingTop: inset.top + 8, paddingBottom: inset.bottom + 28, gap: 18, width: "100%", maxWidth: 520, alignSelf: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace("/bienvenue"))} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
            <ChevronLeft color={C.ink} size={24} />
          </Pressable>
          <Image source={require("../../assets/logo.png")} accessibilityLabel="e-team" resizeMode="contain" style={{ width: 125, height: 32 }} />
        </View>
        <View style={{ gap: 6 }}>
          <T v="title" accessibilityRole="header">{title}</T>
          {intro ? <T color={C.muted}>{intro}</T> : null}
        </View>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
