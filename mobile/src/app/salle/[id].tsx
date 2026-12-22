import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import VideoRoom from "@/components/VideoRoom";
import { C } from "@/lib/theme";
import { useSend } from "@/lib/useSend";

type Room = { url: string; token: string };

/** Salle vidéo du cours. */
export default function RoomScreen() {
  const { id, avec, direct } = useLocalSearchParams<{ id: string; avec?: string; /** Cours en direct (collectif). */ direct?: string }>();
  const page = direct ? (`/direct/${id}` as const) : (`/cours/${id}` as const);
  const { send, error } = useSend();
  const [room, setRoom] = useState<Room | null>(null);

  const enter = useCallback(() => send<{ room: Room | null }>(`${direct ? "direct" : "cours"}/${encodeURIComponent(id)}/entrer`, { mode: "video" }).then((r) => r?.room && setRoom(r.room)), [send, id, direct]);
  useEffect(() => {
    enter();
  }, [enter]);

  const leave = useCallback(() => (router.canGoBack() ? router.back() : router.replace(page)), [page]);
  if (!room) return <View style={{ flex: 1, backgroundColor: C.surface }}><Header title="Salle de cours" /><Loading error={error} retry={enter} /></View>;
  return <VideoRoom room={room} title={avec || "l'autre personne"} quiet={!!direct} onLeave={leave} />;
}
