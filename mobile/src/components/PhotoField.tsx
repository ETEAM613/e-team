import { useState } from "react";
import { Image, View } from "react-native";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Camera } from "lucide-react-native";
import { C } from "@/lib/theme";
import { Alert, Button, T } from "./ui";

const SIZE = 480;

/** Photo choisie dans le téléphone, recadrée en carré et allégée avant l'envoi. */
export default function PhotoField({ value, onChange, hint }: { value: string; onChange: (photo: string) => void; hint: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function choose() {
    setBusy(true);
    setError("");
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
      const a = r.canceled ? null : r.assets[0];
      if (!a) return;
      const side = Math.min(a.width, a.height);
      const image = await ImageManipulator.manipulate(a.uri)
        .crop({ originX: Math.floor((a.width - side) / 2), originY: Math.floor((a.height - side) / 2), width: side, height: side })
        .resize({ width: SIZE, height: SIZE })
        .renderAsync();
      const { base64 } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
      if (!base64) throw new Error("photo");
      onChange(`data:image/jpeg;base64,${base64.replace(/^data:[^,]+,/, "")}`);
    } catch {
      setError("Cette photo n'a pas pu être lue. Essaie avec une autre.");
    } finally {
      setBusy(false);
    }
  }
  const box = { width: 96, height: 96, borderRadius: 28, backgroundColor: C.brand50 };
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        {value ? <Image source={{ uri: value }} accessibilityLabel="Ta photo" style={box} /> : <View style={[box, { alignItems: "center", justifyContent: "center" }]}><Camera color={C.brand600} size={30} /></View>}
        <View style={{ flex: 1, gap: 8, alignItems: "flex-start" }}>
          <T v="small">{hint}</T>
          <Button small kind="soft" label={value ? "Changer la photo" : "Choisir une photo"} busy={busy} onPress={choose} />
        </View>
      </View>
      {error ? <Alert>{error}</Alert> : null}
    </View>
  );
}
