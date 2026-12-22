import { View } from "react-native";
import { C } from "@/lib/theme";
import { Button, T } from "./ui";

export type VideoRoomProps = { room: { url: string; token: string }; title: string; /** Cours en groupe : on entre micro et caméra coupés. */ quiet?: boolean; onLeave: () => void };

/** La vidéo ne marche que dans l'application installée. */
export default function VideoRoom({ onLeave }: VideoRoomProps) {
  return (
    <View style={{ flex: 1, backgroundColor: C.ink, alignItems: "center", justifyContent: "center", gap: 16, padding: 24 }}>
      <T center color={C.white}>La vidéo s&apos;ouvre dans l&apos;application, sur ton téléphone.</T>
      <Button label="Retour au cours" kind="white" onPress={onLeave} />
    </View>
  );
}
