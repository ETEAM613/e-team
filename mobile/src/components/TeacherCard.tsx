import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { BadgeCheck } from "lucide-react-native";
import { C } from "@/lib/theme";
import Avatar from "./Avatar";
import { Card, Chip, T, wrap } from "./ui";

export type TeacherSummary = { slug: string; name: string; verified: boolean; sos: boolean; subjects: string[]; languages: string[]; excerpt: string };

/** Enseignant dans une liste. `child` : enfant pour qui on cherche (déjà choisi au moment de réserver). */
export default function TeacherCard({ t, child }: { t: TeacherSummary; child?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t.name}, ${t.subjects.join(", ")}. Voir la fiche`}
      onPress={() => router.push({ pathname: "/enseignant/[slug]", params: child ? { slug: t.slug, enfant: child } : { slug: t.slug } })}
      style={({ pressed }) => pressed && { opacity: 0.8 }}
    >
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Avatar name={t.name} slug={t.slug} size={56} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <T v="name" style={{ flexShrink: 1 }}>{t.name}</T>
              {t.verified ? <BadgeCheck color={C.brand600} size={17} /> : null}
            </View>
            <T v="small">{t.languages.join(", ")}{t.sos ? " · Répond aux SOS" : ""}</T>
          </View>
        </View>
        <View style={wrap}>{t.subjects.slice(0, 4).map((x) => <Chip key={x} label={x} small />)}{t.subjects.length > 4 ? <Chip label={`+ ${t.subjects.length - 4}`} small /> : null}</View>
        {t.excerpt ? <T color={C.muted}>{t.excerpt}</T> : null}
      </Card>
    </Pressable>
  );
}
