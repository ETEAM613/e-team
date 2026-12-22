import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { T } from "./ui";

// Photos déjà reçues, pour ne pas les redemander à chaque écran
const photos = new Map<string, Promise<string | null>>();

function loadPhoto(slug: string, token: string | null) {
  let p = photos.get(slug);
  if (!p) {
    p = api<{ photo: string | null }>(`photo/${encodeURIComponent(slug)}`, { token }).then(
      (r) => r.photo,
      () => {
        photos.delete(slug);
        return null;
      },
    );
    photos.set(slug, p);
  }
  return p;
}

/** Photo de l'enseignant (si `slug` est donné), sinon ses initiales. Décoratif : le nom est toujours écrit à côté. */
export default function Avatar({ name, slug, size = 48 }: { name: string; slug?: string | null; size?: number }) {
  const { token } = useSession();
  const [photo, setPhoto] = useState<{ slug: string; uri: string | null } | null>(null);
  useEffect(() => {
    if (!slug) return;
    let on = true;
    loadPhoto(slug, token).then((uri) => on && setPhoto({ slug, uri }));
    return () => {
      on = false;
    };
  }, [slug, token]);

  const box = { width: size, height: size, borderRadius: size * 0.3 };
  const uri = photo && photo.slug === slug ? photo.uri : null;
  if (uri) return <Image source={{ uri }} accessible={false} style={[box, { backgroundColor: C.brand50 }]} />;
  const initials = name.replace(/^(Rav|Rabbanit)\s+/i, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[box, { backgroundColor: C.brand600, alignItems: "center", justifyContent: "center" }]}>
      <T color={C.white} maxFontSizeMultiplier={1} style={{ fontFamily: F.bold, fontSize: size * 0.32, lineHeight: size * 0.42 }}>{initials}</T>
    </View>
  );
}
