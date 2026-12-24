import { useState, type ReactNode } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { SendHorizontal } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { cap, dayKey, hour, longDay } from "@/lib/dates";
import { C, F } from "@/lib/theme";
import Avatar from "./Avatar";
import Header from "./Header";
import Ticks, { type MessageState } from "./Ticks";
import { Alert, T } from "./ui";

export type ChatMessage = { id: string; mine: boolean; body: string; at: string; /** Seulement pour mes messages. */ state?: MessageState | null };

type Props = { title: string; teacherSlug: string | null; messages: ChatMessage[]; onSend: (body: string) => Promise<boolean>; busy: boolean; error: string; /** Pourquoi on ne peut plus écrire. */ closed?: string | null; action?: ReactNode };

export default function Chat({ title, teacherSlug, messages, onSend, busy, error, closed, action }: Props) {
  const inset = useSafeAreaInsets();
  const [text, setText] = useState("");
  const ready = !!text.trim() && !busy;

  async function submit() {
    if (!ready) return;
    const sent = text;
    // On n'efface que ce qui est parti (la personne a pu continuer à écrire)
    if (await onSend(sent.trim())) setText((t) => (t === sent ? "" : t));
  }

  // La liste est à l'envers : elle s'ouvre sur les derniers messages
  const list = [...messages].reverse();
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: C.surface }}>
      <Header title={title} left={<Avatar name={title} slug={teacherSlug} size={38} />} action={action} />
      <FlatList
        inverted={list.length > 0}
        data={list}
        keyExtractor={(m) => m.id}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 12, width: "100%", maxWidth: 700, alignSelf: "center" }}
        ListEmptyComponent={<T center color={C.muted} style={{ padding: 24 }}>Présente-toi et pose tes questions. Si {title} n&apos;est pas en ligne, un e-mail lui est envoyé.</T>}
        renderItem={({ item: m, index }) => {
          const before = list[index + 1];
          const newDay = !before || dayKey(before.at) !== dayKey(m.at);
          return (
            <View style={{ paddingVertical: 4 }}>
              {newDay ? <T v="small" center style={{ paddingVertical: 10 }}>{cap(longDay(m.at))}</T> : null}
              <View style={{ alignSelf: m.mine ? "flex-end" : "flex-start", maxWidth: "82%", borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: m.mine ? "#e6e0ff" : C.white, borderWidth: m.mine ? 0 : 1, borderColor: C.line, ...(m.mine ? { borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 }) }}>
                <T selectable>{m.body}</T>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4 }}>
                  <T v="small" style={{ fontSize: 12, lineHeight: 17 }}>{hour(m.at)}</T>
                  {m.mine && m.state ? <Ticks state={m.state} /> : null}
                </View>
              </View>
            </View>
          );
        }}
      />
      <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: inset.bottom + 10, gap: 8, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line }}>
        {error ? <Alert>{error}</Alert> : null}
        {closed ? (
          <T center color={C.muted} style={{ paddingVertical: 10 }}>{closed}</T>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            <TextInput accessibilityLabel="Ton message" placeholder="Ton message" placeholderTextColor={C.muted} value={text} onChangeText={setText} multiline {...(Platform.OS === "web" ? { rows: 1 } : null)} maxLength={2000} maxFontSizeMultiplier={1.4} style={{ flex: 1, minWidth: 0, minHeight: 48, maxHeight: 130, borderRadius: 24, borderWidth: 1, borderColor: "#d8d2ee", backgroundColor: C.surface, paddingHorizontal: 18, paddingTop: 13, paddingBottom: 13, fontFamily: F.medium, fontSize: 16, color: C.ink }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Envoyer" accessibilityState={{ disabled: !ready, busy }} disabled={!ready} onPress={submit} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.brand600, alignItems: "center", justifyContent: "center", opacity: ready || busy ? 1 : 0.45 }}>
              {busy ? <ActivityIndicator color={C.white} /> : <SendHorizontal color={C.white} size={21} />}
            </Pressable>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
