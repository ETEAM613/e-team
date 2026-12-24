import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Daily, { DailyMediaView, type DailyCall, type DailyParticipant } from "@daily-co/react-native-daily-js";
import * as Linking from "expo-linking";
import { StatusBar } from "expo-status-bar";
import { Mic, MicOff, PhoneOff, SwitchCamera, Video, VideoOff } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "@/lib/theme";
import { useAwake } from "@/lib/useAwake";
import { Button, T } from "./ui";

export type VideoRoomProps = { room: { url: string; token: string }; title: string; /** Cours en groupe : on entre micro et caméra coupés. */ quiet?: boolean; onLeave: () => void };

// Cours en groupe : on n'affiche que quelques personnes, pour ne pas ralentir le téléphone
const MAX_SMALL = 6;

/** Image et son d'une personne, seulement quand ils arrivent vraiment. */
const track = (p: DailyParticipant, kind: "video" | "audio" | "screenVideo" | "screenAudio") => {
  const t = p.tracks[kind];
  return t?.state === "playable" ? (t.persistentTrack ?? null) : null;
};

/** Salle de cours : la même que sur le site (l'un peut être sur le site, l'autre dans l'application). */
export default function VideoRoom({ room, title, quiet, onLeave }: VideoRoomProps) {
  useAwake("cours");
  const inset = useSafeAreaInsets();
  const call = useRef<DailyCall | null>(null);
  const [people, setPeople] = useState<DailyParticipant[]>([]);
  const [phase, setPhase] = useState<"joining" | "joined" | "error">("joining");
  const [mic, setMic] = useState(!quiet);
  const [cam, setCam] = useState(!quiet);
  const [denied, setDenied] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const leave = useRef(onLeave);
  useEffect(() => {
    leave.current = onLeave;
  }, [onLeave]);

  const { url, token } = room;
  useEffect(() => {
    let on = true;
    let mine: DailyCall | null = null;
    (async () => {
      // Une seule salle à la fois : on ferme celle qui resterait ouverte
      const old = Daily.getCallInstance();
      if (old && !old.isDestroyed()) await old.destroy();
      if (!on) return;
      const c = Daily.createCallObject({ startVideoOff: !!quiet, startAudioOff: !!quiet });
      mine = c;
      call.current = c;
      const sync = () => {
        if (!on || c.isDestroyed()) return;
        setPeople(Object.values(c.participants()));
        setMic(c.localAudio());
        setCam(c.localVideo());
      };
      c.on("participant-joined", sync);
      c.on("participant-updated", sync);
      c.on("participant-left", sync);
      c.on("joined-meeting", () => {
        if (on) setPhase("joined");
        sync();
      });
      c.on("camera-error", (e) => {
        if (on && e?.error.type === "permissions") setDenied(true);
      });
      // Salle fermée à la fin du cours, ou connexion perdue pour de bon
      c.on("error", () => on && setPhase("error"));
      await c.join({ url, token });
    })().catch(() => on && setPhase("error"));
    return () => {
      on = false;
      call.current = null;
      if (mine && !mine.isDestroyed()) mine.destroy().catch(() => {});
    };
  }, [url, token, attempt, quiet]);

  const me = people.find((p) => p.local);
  const others = people.filter((p) => !p.local);
  const sharing = others.find((p) => track(p, "screenVideo"));
  const main = sharing ?? others.find((p) => p.owner) ?? others[0];
  const rest = others.filter((p) => p !== main).slice(0, MAX_SMALL);

  if (phase === "error")
    return (
      <Message>
        <T v="h2" center color={C.white}>La connexion à la salle est coupée</T>
        <T center color="rgba(255,255,255,0.8)">Vérifie Internet, puis réessaie. Si l&apos;heure du cours est passée, la salle est fermée.</T>
        <Button label="Réessayer" kind="white" onPress={() => { setPeople([]); setPhase("joining"); setAttempt((n) => n + 1); }} />
        <Button label="Retour au cours" kind="soft" onPress={onLeave} />
      </Message>
    );

  return (
    <View style={{ flex: 1, backgroundColor: C.ink }}>
      <StatusBar style="light" />
      {main ? (
        <Person p={main} screen={!!sharing} style={StyleSheet.absoluteFill} />
      ) : (
        <Message>
          <ActivityIndicator color={C.white} />
          <T center color={C.white}>{phase === "joining" ? "Ouverture de la salle…" : `On attend ${title}`}</T>
        </Message>
      )}

      <View style={{ position: "absolute", top: inset.top + 10, left: 14, right: 14, flexDirection: "row", justifyContent: "space-between", gap: 10 }} pointerEvents="box-none">
        <View style={{ flex: 1, gap: 8 }} pointerEvents="box-none">
          {denied ? (
            <View style={{ borderRadius: 18, padding: 14, gap: 10, backgroundColor: C.white }}>
              <T>e-team n&apos;a pas accès à ta caméra ou à ton micro.</T>
              <Button label="Ouvrir les réglages" small onPress={() => Linking.openSettings()} />
            </View>
          ) : null}
          {rest.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {rest.map((p) => <Person key={p.session_id} p={p} style={s.small} front />)}
            </ScrollView>
          ) : null}
        </View>
        {me ? <Person p={me} style={[s.small, s.me]} front /> : null}
      </View>

      <View style={{ position: "absolute", left: 0, right: 0, bottom: inset.bottom + 52, flexDirection: "row", justifyContent: "center", gap: 14 }}>
        <Control label={mic ? "Couper le micro" : "Ouvrir le micro"} off={!mic} onPress={() => call.current?.setLocalAudio(!mic)}>{mic ? <Mic color={C.white} size={24} /> : <MicOff color={C.ink} size={24} />}</Control>
        <Control label={cam ? "Couper la caméra" : "Ouvrir la caméra"} off={!cam} onPress={() => call.current?.setLocalVideo(!cam)}>{cam ? <Video color={C.white} size={24} /> : <VideoOff color={C.ink} size={24} />}</Control>
        <Control label="Changer de caméra" onPress={() => call.current?.cycleCamera().catch(() => {})}><SwitchCamera color={C.white} size={24} /></Control>
        <Control label="Quitter le cours" red onPress={() => leave.current()}><PhoneOff color={C.white} size={24} /></Control>
      </View>
      <View pointerEvents="none" style={{ position: "absolute", left: 14, right: 14, bottom: inset.bottom + 6, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: "rgba(15,10,46,0.6)" }}>
        <T center color={C.white} maxFontSizeMultiplier={1.2} style={{ fontSize: 12, lineHeight: 16 }}>Pour la sécurité de tous, l&apos;équipe e-team peut voir et écouter ce cours en direct.</T>
      </View>
    </View>
  );
}

function Message({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, backgroundColor: C.ink, alignItems: "center", justifyContent: "center", gap: 16, padding: 28 }}>{children}</View>;
}

function Person({ p, screen, front, style }: { p: DailyParticipant; screen?: boolean; front?: boolean; style: object }) {
  const video = track(p, screen ? "screenVideo" : "video");
  // On ne s'entend jamais soi-même
  const audio = p.local ? null : track(p, "audio");
  return (
    <View style={[{ backgroundColor: "#241d52", alignItems: "center", justifyContent: "center", overflow: "hidden" }, style]}>
      <DailyMediaView videoTrack={video} audioTrack={audio} mirror={p.local} zOrder={front ? 1 : 0} objectFit={screen ? "contain" : "cover"} style={StyleSheet.absoluteFill as object} />
      {screen ? <DailyMediaView videoTrack={null} audioTrack={track(p, "screenAudio")} style={{ width: 0, height: 0 }} /> : null}
      {video ? null : <T center color={C.white} numberOfLines={2} style={{ fontFamily: F.bold, paddingHorizontal: 6, fontSize: front ? 13 : 20, lineHeight: front ? 17 : 26 }}>{p.local ? "Moi" : p.user_name}</T>}
    </View>
  );
}

function Control({ label, off, red, onPress, children }: { label: string; off?: boolean; red?: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.control, off && { backgroundColor: C.white }, red && { backgroundColor: C.sos }, pressed && { opacity: 0.7 }]}>
      {children}
    </Pressable>
  );
}

const s = StyleSheet.create({
  small: { width: 104, height: 146, borderRadius: 18 },
  me: { borderWidth: 2, borderColor: "rgba(255,255,255,0.7)" },
  control: { width: 60, height: 60, borderRadius: 30, backgroundColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center" },
});
