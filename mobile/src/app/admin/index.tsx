import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import * as Linking from "expo-linking";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ChevronLeft, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { Alert, Button, T } from "@/components/ui";
import { SITE } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

const VIDEO = /^https:\/\/[\w-]+\.daily\.co\/[\w-]+\?t=[\w.-]+$/;

/** Toute l'administration du site, ouverte avec le compte du téléphone. */
export default function AdminScreen() {
  const { vers } = useLocalSearchParams<{ vers?: string }>();
  const { token, home, refresh } = useSession();
  const inset = useSafeAreaInsets();
  const web = useRef<WebView<object>>(null);
  const [canBack, setCanBack] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const allowed = home?.user.role === "admin";

  const close = useCallback(() => {
    refresh();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [refresh]);
  const back = useCallback(() => (canBack && !failed ? web.current?.goBack() : close()), [canBack, failed, close]);

  // Bouton « retour » d'Android : page précédente, puis fermeture
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  // L'adresse ne change que pour ouvrir une autre page ou réessayer
  const source = useMemo(() => ({ uri: `${SITE}/api/app/ouvrir?vers=${encodeURIComponent(vers ?? "/admin")}&n=${attempt}`, headers: { Authorization: `Bearer ${token}` } }), [vers, token, attempt]);

  const fail = () => {
    setFailed(true);
    refresh();
  };

  /** Les pages du site restent ici ; les PDF, WhatsApp, e-mails et autres sites s'ouvrent à part. */
  const stay = (url: string) => {
    if (url === "about:blank" || url.startsWith(`${SITE}/`)) {
      if (!url.startsWith(`${SITE}/recu/`)) return true;
      WebBrowser.openBrowserAsync(url).catch(() => {});
      return false;
    }
    if (/^(https:|mailto:|tel:|whatsapp:)/.test(url)) Linking.openURL(url).catch(() => {});
    return false;
  };

  /** Le site demande d'ouvrir une salle vidéo : c'est celle de l'application qui s'ouvre. */
  const onMessage = (e: WebViewMessageEvent) => {
    // Android ne donne que « https://e-team.fr », sans barre à la fin
    if (!`${e.nativeEvent.url}/`.startsWith(`${SITE}/`)) return;
    try {
      const m = JSON.parse(e.nativeEvent.data) as { video?: unknown; watch?: unknown };
      if (typeof m.video === "string" && VIDEO.test(m.video)) router.push({ pathname: "/admin/regarder", params: { video: m.video, seul: m.watch ? "1" : "" } });
    } catch {}
  };

  useEffect(() => {
    if (home && !allowed) router.replace("/");
  }, [home, allowed]);
  if (!token || !allowed) return null;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: C.surface, paddingBottom: inset.bottom }}>
      <View style={{ paddingTop: inset.top + 8, paddingBottom: 8, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Round label="Retour" onPress={back}><ChevronLeft color={C.ink} size={24} /></Round>
        <T v="h2" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>Administration</T>
        <Round label="Fermer l'administration" onPress={close}><X color={C.ink} size={22} /></Round>
      </View>
      {failed ? (
        <View style={{ padding: 18, gap: 14 }}>
          <Alert>L&apos;administration ne s&apos;ouvre pas. Vérifie Internet, puis réessaie.</Alert>
          <Button label="Réessayer" onPress={() => { setFailed(false); setAttempt((n) => n + 1); }} />
        </View>
      ) : (
        <WebView<object>
          ref={web}
          source={source}
          style={{ flex: 1, backgroundColor: C.surface }}
          originWhitelist={["*"]}
          applicationNameForUserAgent="eteam-app"
          setSupportMultipleWindows={false}
          allowsBackForwardNavigationGestures
          pullToRefreshEnabled
          startInLoadingState
          renderLoading={() => <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: C.surface }}><ActivityIndicator color={C.brand600} size="large" accessibilityLabel="Chargement" /></View>}
          downloadingMessage="Téléchargement du document…"
          onShouldStartLoadWithRequest={(r) => (r.isTopFrame === false ? true : stay(r.url))}
          onNavigationStateChange={(s) => {
            setCanBack(s.canGoBack);
            // Session terminée : l'application redemande la connexion
            if (s.url.startsWith(`${SITE}/connexion`)) close();
          }}
          onError={fail}
          onHttpError={(e) => (e.nativeEvent.statusCode === 401 || e.nativeEvent.statusCode === 403 || e.nativeEvent.statusCode >= 500) && fail()}
          onContentProcessDidTerminate={() => web.current?.reload()}
          onRenderProcessGone={() => setAttempt((n) => n + 1)}
          onMessage={onMessage}
        />
      )}
    </KeyboardAvoidingView>
  );
}

function Round({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: "center", justifyContent: "center" }}>
      {children}
    </Pressable>
  );
}
