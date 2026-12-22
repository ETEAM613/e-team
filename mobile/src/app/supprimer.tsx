import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "@/components/Header";
import { Alert, Button, Card, Field, T } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useSend } from "@/lib/useSend";

export default function DeleteScreen() {
  const inset = useSafeAreaInsets();
  const { home, signOut } = useSession();
  const [password, setPassword] = useState("");
  const { send, busy, error } = useSend();
  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <Header title="Supprimer mon compte" />
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, paddingBottom: inset.bottom + 32, gap: 14 }}>
        <Card style={{ gap: 6 }}>
          <T v="name">Ce qui est supprimé</T>
          <T>Ton nom, ton e-mail, ton profil, tes enfants, tes messages et le suivi de tes visites.</T>
          <T v="name" style={{ marginTop: 8 }}>Ce qui s&apos;arrête</T>
          <T>Tes cours à venir sont annulés et l&apos;autre personne est prévenue. Ton parrainage et tes dons mensuels s&apos;arrêtent.</T>
          <T v="name" style={{ marginTop: 8 }}>Ce que nous gardons</T>
          <T>Les dons et reçus fiscaux (la loi nous y oblige), l&apos;historique des cours sans ton nom, et les signalements de sécurité.</T>
        </Card>
        <T>Compte : {home?.user.email}</T>
        <Field label="Ton mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" />
        {error ? <Alert>{error}</Alert> : null}
        <Button
          label="Supprimer mon compte pour toujours"
          color={C.sosDark}
          disabled={!password}
          busy={busy}
          onPress={async () => {
            if (await send("supprimer", { password })) await signOut();
          }}
        />
      </ScrollView>
    </View>
  );
}
