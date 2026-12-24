import { useEffect } from "react";
import { BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque/800ExtraBold";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import NotificationTaps from "@/components/NotificationTaps";
import { SessionProvider, useSession } from "@/lib/session";
import { C } from "@/lib/theme";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SessionProvider>
      <Screens />
    </SessionProvider>
  );
}

function Screens() {
  const { ready, token } = useSession();
  const [loaded, fontError] = useFonts({ BricolageGrotesque_800ExtraBold, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold });
  const show = ready && (loaded || !!fontError);
  useEffect(() => {
    if (show) SplashScreen.hideAsync();
  }, [show]);
  if (!show) return null;

  return (
    <>
    {token ? <NotificationTaps token={token} /> : null}
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.surface } }}>
      <Stack.Protected guard={!!token} redirectTo="/bienvenue">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="reserver/[slug]" />
        <Stack.Screen name="cours/[id]" />
        <Stack.Screen name="salle/[id]" options={{ gestureEnabled: false }} />
        <Stack.Screen name="messages/[id]" />
        <Stack.Screen name="ecrire/[slug]" />
        <Stack.Screen name="binome/index" />
        <Stack.Screen name="mes-cours" />
        <Stack.Screen name="profil" />
        <Stack.Screen name="supprimer" />
        <Stack.Screen name="horaires" />
        <Stack.Screen name="engagement" />
        <Stack.Screen name="ma-fiche" />
        <Stack.Screen name="mes-directs" />
        <Stack.Screen name="admin/index" options={{ gestureEnabled: false }} />
        <Stack.Screen name="admin/regarder" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!token} redirectTo="/">
        <Stack.Screen name="bienvenue" />
        <Stack.Screen name="decouvrir" />
        <Stack.Screen name="connexion" />
        <Stack.Screen name="inscription" />
        <Stack.Screen name="mot-de-passe" />
      </Stack.Protected>
      {/* Lisibles aussi sans compte, comme sur le site */}
      <Stack.Screen name="infos/[page]" />
      <Stack.Screen name="enseignant/[slug]" />
      <Stack.Screen name="femmes" />
      <Stack.Screen name="enfants" />
      <Stack.Screen name="direct/index" />
      <Stack.Screen name="direct/[id]" />
      <Stack.Screen name="don" />
      <Stack.Screen name="retour" />
      <Stack.Screen name="contact" />
      <Stack.Screen name="transparence" />
    </Stack>
    </>
  );
}
