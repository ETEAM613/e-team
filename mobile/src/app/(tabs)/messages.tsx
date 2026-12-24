import { FlatList, Pressable, View } from "react-native";
import { router } from "expo-router";
import { MessageCircle } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "@/components/Avatar";
import Loading from "@/components/Loading";
import Ticks, { TICK_LABEL, type MessageState } from "@/components/Ticks";
import { Alert, Button, T } from "@/components/ui";
import { shortWhen } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { usePoll } from "@/lib/usePoll";

type Conversation = { id: string; name: string; teacherSlug: string | null; last: string; lastAt: string; unread: number; /** Où en est le dernier message, s'il est de moi. */ state?: MessageState | null };

export default function Messages() {
  const inset = useSafeAreaInsets();
  const teacher = useSession().home?.user.role === "enseignant";
  const { data, error, reload } = useApi<{ conversations: Conversation[] }>("messages");
  usePoll(reload, 10);
  return (
    <FlatList
      style={{ backgroundColor: C.surface }}
      contentContainerStyle={{ paddingTop: inset.top + 16, paddingBottom: 32, paddingHorizontal: 18, width: "100%", maxWidth: 600, alignSelf: "center" }}
      data={data?.conversations ?? []}
      keyExtractor={(c) => c.id}
      ListHeaderComponent={
        <View style={{ gap: 12, paddingBottom: 10 }}>
          <T v="title" accessibilityRole="header">Messages</T>
          {error && data ? <Alert>{error}</Alert> : null}
        </View>
      }
      renderItem={({ item: c }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${c.name}. ${c.unread ? `${c.unread} message${c.unread > 1 ? "s" : ""} non lu${c.unread > 1 ? "s" : ""}. ` : ""}${c.last}${c.state ? `. ${TICK_LABEL[c.state]}` : ""}`}
          onPress={() => router.push(`/messages/${c.id}`)}
          style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 76, borderBottomWidth: 1, borderBottomColor: C.line }, pressed && { opacity: 0.7 }]}
        >
          <Avatar name={c.name} slug={c.teacherSlug} />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <T v="name" numberOfLines={1} style={{ flex: 1 }}>{c.name}</T>
              <T v="small">{shortWhen(c.lastAt)}</T>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              {c.state ? <Ticks state={c.state} /> : null}
              <T numberOfLines={1} color={c.unread ? C.ink : C.muted} style={{ flex: 1, fontFamily: c.unread ? F.bold : F.medium }}>{c.last}</T>
              {c.unread ? (
                <View style={{ minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, backgroundColor: C.brand600, alignItems: "center", justifyContent: "center" }}>
                  <T color={C.white} maxFontSizeMultiplier={1.1} style={{ fontFamily: F.bold, fontSize: 13, lineHeight: 17 }}>{c.unread}</T>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
      )}
      ListEmptyComponent={
        !data ? (
          <Loading error={error} retry={reload} />
        ) : (
          <View style={{ alignItems: "center", gap: 14, paddingTop: 70 }}>
            <MessageCircle color={C.brand600} size={44} />
            <T v="h2" center>Pas encore de message</T>
            <T center color={C.muted}>{teacher ? "Les messages de tes élèves arriveront ici." : "Écris à un enseignant depuis sa fiche, ou à un binôme."}</T>
            {teacher ? null : <Button label="Trouver un enseignant" onPress={() => router.navigate("/trouver")} />}
          </View>
        )
      }
    />
  );
}
