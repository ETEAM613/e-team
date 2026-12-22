import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { ChevronRight, Radio } from "lucide-react-native";
import { duration, when } from "@/lib/dates";
import { C } from "@/lib/theme";
import Avatar from "./Avatar";
import { Card, T } from "./ui";

export type LessonSummary = { id: string; startsAt: string; durationMin: number; subject: string | null; with: string; teacherSlug: string | null; childName: string | null };
export type LiveSummary = { id: string; title: string; teacherName: string; startsAt: string; durationMin: number; registered: boolean };

export function LessonCard({ l, title, note }: { l: LessonSummary; title?: string; note?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/cours/${l.id}`)} style={({ pressed }) => pressed && { opacity: 0.8 }}>
      <Card style={{ gap: 10 }}>
        <T v="label" color={C.brand700}>{title ?? when(l.startsAt)}</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Avatar name={l.with} slug={l.teacherSlug} />
          <View style={{ flex: 1 }}>
            <T v="name">{l.with}</T>
            <T v="small">{[l.subject, duration(l.durationMin), l.teacherSlug && l.childName ? `pour ${l.childName}` : null, note].filter(Boolean).join(" · ")}</T>
          </View>
          <ChevronRight color={C.muted} size={20} />
        </View>
      </Card>
    </Pressable>
  );
}

export function LiveCard({ l }: { l: LiveSummary }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/direct/${l.id}`)} style={({ pressed }) => pressed && { opacity: 0.8 }}>
      <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: C.brand50 }}><Radio color={C.brand700} size={22} /></View>
        <View style={{ flex: 1 }}>
          <T v="name">{l.title}</T>
          <T v="small">{l.teacherName} · {when(l.startsAt)} · {l.registered ? "inscription faite" : "gratuit"}</T>
        </View>
        <ChevronRight color={C.muted} size={20} />
      </Card>
    </Pressable>
  );
}
