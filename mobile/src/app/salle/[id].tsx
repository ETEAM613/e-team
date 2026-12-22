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
  const { id, avec } = useLocalSearchParams<{ id: string; avec?: string }>();
  const { send, error } = useSend();
  const [room, setRoom] = useState<Room | null>(null);

  const enter = useCallback(() => send<{ room: Room | null }>(`cours/${encodeURIComponent(id)}/entrer`, { mode: "video" }).then((r) => r?.room && setRoom(r.room)), [send, id]);
  useEffect(() => {
    enter();
  }, [enter]);

  const leave = useCallback(() => (router.canGoBack() ? router.back() : router.replace(`/cours/${id}`)), [id]);
  if (!room) return <View style={{ flex: 1, backgroundColor: C.surface }}><Header title="Salle de cours" /><Loading error={error} retry={enter} /></View>;
  return <VideoRoom room={room} title={avec || "l'autre personne"} onLeave={leave} />;
}
