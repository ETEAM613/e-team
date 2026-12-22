import { useEffect } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Chat from "@/components/Chat";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useSend } from "@/lib/useSend";

/** Écrire à un enseignant : ouvre la conversation existante, ou en commence une nouvelle. */
export default function Write() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, error, reload } = useApi<{ id: string | null; name: string }>(`messages/avec/${encodeURIComponent(slug)}`);
  const { send, busy, error: sendError } = useSend();
  const existing = data?.id;
  useEffect(() => {
    if (existing) router.replace(`/messages/${existing}`);
  }, [existing]);

  if (!data || existing) return <View style={{ flex: 1, backgroundColor: C.surface }}><Header title="Écrire" /><Loading error={error} retry={reload} /></View>;
  return (
    <Chat
      title={data.name}
      teacherSlug={slug}
      messages={[]}
      busy={busy}
      error={sendError}
      onSend={async (body) => {
        const r = await send<{ id: string }>("messages", { teacher: slug, body });
        if (r) router.replace(`/messages/${r.id}`);
        return !!r;
      }}
    />
  );
}
