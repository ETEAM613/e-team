import { type PropsWithChildren } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C } from "@/lib/theme";
import { T } from "./ui";

/** Panneau qui monte du bas de l'écran. */
export default function Sheet({ open, title, onClose, children }: PropsWithChildren<{ open: boolean; title: string; onClose: () => void }>) {
  const inset = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel="Fermer" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(14,11,38,0.5)" }]} />
        <View style={{ maxHeight: "85%", borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: C.surface }}>
          <View style={{ flexDirection: "row", alignItems: "center", padding: 18, paddingBottom: 6 }}>
            <T v="h2" accessibilityRole="header" style={{ flex: 1 }}>{title}</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Fermer" onPress={onClose} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
              <X color={C.ink} size={22} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, paddingTop: 8, paddingBottom: inset.bottom + 20, gap: 14, width: "100%", maxWidth: 600, alignSelf: "center" }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
