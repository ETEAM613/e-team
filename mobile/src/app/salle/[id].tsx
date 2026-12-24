import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Square, SquareCheckBig } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import VideoRoom from "@/components/VideoRoom";
import { Alert, Button, Card, LinkText, T } from "@/components/ui";
import { C } from "@/lib/theme";
import { openPath } from "@/lib/links";
import { useSend } from "@/lib/useSend";

type Room = { url: string; token: string };
/** Case à cocher une seule fois, avant la première vidéo (texte envoyé par le site). */
type Terms = { title: string; text: string; check: string; missing: string };

/** Salle vidéo du cours. */
export default function RoomScreen() {
  const { id, avec, direct } = useLocalSearchParams<{ id: string; avec?: string; /** Cours en direct (collectif). */ direct?: string }>();
  const page = direct ? (`/direct/${id}` as const) : (`/cours/${id}` as const);
  const inset = useSafeAreaInsets();
  const { send, busy, error } = useSend();
  const [room, setRoom] = useState<Room | null>(null);
  const [terms, setTerms] = useState<Terms | null>(null);
  const [ok, setOk] = useState(false);
  const [missing, setMissing] = useState(false);

  const enter = useCallback((accept?: boolean) => send<{ room: Room | null; terms?: Terms }>(`${direct ? "direct" : "cours"}/${encodeURIComponent(id)}/entrer`, { mode: "video", terms: accept === true }).then((r) => {
      if (r?.terms) setTerms(r.terms);
      else if (r?.room) setRoom(r.room);
    }), [send, id, direct]);
  useEffect(() => {
    enter();
  }, [enter]);

  const leave = useCallback(() => (router.canGoBack() ? router.back() : router.replace(page)), [page]);
  if (!room && terms)
    return (
      <View style={{ flex: 1, backgroundColor: C.surface }}>
        <Header title="Salle de cours" />
        <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, paddingBottom: inset.bottom + 32, gap: 14 }}>
          <Card style={{ gap: 14 }}>
            <T v="h2" accessibilityRole="header">{terms.title}</T>
            <T>{terms.text}</T>
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: ok }} aria-checked={ok} accessibilityLabel={terms.check} onPress={() => { setOk(!ok); setMissing(false); }} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", minHeight: 48 }}>
              {ok ? <SquareCheckBig color={C.brand600} size={26} /> : <Square color={C.brand600} size={26} />}
              <T style={{ flex: 1 }}>{terms.check}</T>
            </Pressable>
            {missing ? <Alert>{terms.missing}</Alert> : error ? <Alert>{error}</Alert> : null}
            <Button label="Entrer dans le cours" busy={busy} onPress={() => (ok ? enter(true) : setMissing(true))} />
            <LinkText label="Lire les conditions générales" onPress={() => openPath("/conditions")} />
          </Card>
        </ScrollView>
      </View>
    );
  if (!room) return <View style={{ flex: 1, backgroundColor: C.surface }}><Header title="Salle de cours" /><Loading error={error} retry={() => enter()} /></View>;
  return <VideoRoom room={room} title={avec || "l'autre personne"} quiet={!!direct} onLeave={leave} />;
}
