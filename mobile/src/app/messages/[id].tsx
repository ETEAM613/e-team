import { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { EllipsisVertical } from "lucide-react-native";
import Chat, { type ChatMessage } from "@/components/Chat";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import Sheet from "@/components/Sheet";
import { Alert, Button, Chip, Field, T, wrap } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { usePoll } from "@/lib/usePoll";
import { useSend } from "@/lib/useSend";

type Thread = { id: string; name: string; teacherSlug: string | null; block: "me" | "them" | null; team?: boolean; messages: ChatMessage[]; reasons: string[] };

export default function Conversation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { refresh } = useSession();
  const path = `messages/${encodeURIComponent(id)}`;
  const { data, error, reload } = useApi<Thread>(path);
  usePoll(reload, 6);
  const [menu, setMenu] = useState(false);
  const { send, busy, error: sendError, setError } = useSend();

  // Les messages viennent d'être lus : la pastille de l'onglet se met à jour
  const loaded = !!data;
  useEffect(() => {
    if (loaded) refresh();
  }, [loaded, refresh]);

  const post = useCallback(
    async (body: string) => {
      const ok = await send("messages", { conversation: id, body });
      if (ok) await reload();
      return !!ok;
    },
    [send, id, reload],
  );

  if (!data) return <View style={{ flex: 1, backgroundColor: C.surface }}><Header title="Messages" /><Loading error={error} retry={reload} /></View>;
  return (
    <>
      <Chat
        title={data.name}
        teacherSlug={data.teacherSlug}
        messages={data.messages}
        onSend={post}
        busy={busy}
        error={sendError}
        closed={data.block === "me" ? "Tu as bloqué cette personne. Pour lui réécrire, débloque-la avec le menu en haut." : data.block ? "Tu ne peux plus écrire dans cette conversation." : null}
        action={data.team ? undefined : (
          <Pressable accessibilityRole="button" accessibilityLabel="Signaler ou bloquer" onPress={() => { setError(""); setMenu(true); }} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <EllipsisVertical color={C.ink} size={22} />
          </Pressable>
        )}
      />
      <Sheet open={menu} title={data.name} onClose={() => setMenu(false)}>
        {menu ? <Safety path={path} data={data} reload={reload} close={() => setMenu(false)} /> : null}
      </Sheet>
    </>
  );
}

/** Signaler ou bloquer la personne. */
function Safety({ path, data, reload, close }: { path: string; data: Thread; reload: () => Promise<void>; close: () => void }) {
  const [step, setStep] = useState<"menu" | "report" | "block" | "thanks">("menu");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(true);
  const { send, busy, error } = useSend();
  const blocked = data.block === "me";

  async function setBlock(on: boolean) {
    if (!(await send(`${path}/bloquer`, { on }))) return;
    await reload();
    close();
  }
  async function report() {
    if (!(await send(`${path}/signaler`, { reason, details, block: !blocked && alsoBlock }))) return;
    await reload();
    setStep("thanks");
  }

  return (
    <>
      {error ? <Alert>{error}</Alert> : null}
      {step === "menu" ? (
        <>
          <Button label="Signaler" kind="soft" onPress={() => setStep("report")} />
          <Button label={blocked ? "Débloquer" : "Bloquer"} kind="soft" busy={busy} onPress={() => (blocked ? setBlock(false) : setStep("block"))} />
        </>
      ) : step === "block" ? (
        <>
          <T>Vous ne pourrez plus vous écrire ni réserver de cours ensemble. Les cours déjà réservés ne sont pas annulés.</T>
          <Button label="Oui, bloquer" busy={busy} onPress={() => setBlock(true)} />
          <Button label="Non" kind="soft" onPress={() => setStep("menu")} />
        </>
      ) : step === "report" ? (
        <>
          <T color={C.muted}>L&apos;équipe e-team recevra les derniers messages. {data.name} ne saura pas que c&apos;est toi.</T>
          <T v="label">Pourquoi ?</T>
          <View accessibilityRole="radiogroup" accessibilityLabel="Pourquoi ?" style={wrap}>{data.reasons.map((r) => <Chip key={r} role="radio" label={r} on={reason === r} onPress={() => setReason(r)} />)}</View>
          <Field label="Explique en quelques mots (facultatif)" value={details} onChangeText={setDetails} maxLength={1000} multiline style={{ minHeight: 90, paddingTop: 14, textAlignVertical: "top" }} />
          {blocked ? null : <View style={wrap}><Chip label="Bloquer aussi cette personne" on={alsoBlock} onPress={() => setAlsoBlock((v) => !v)} /></View>}
          <Button label="Envoyer le signalement" disabled={!reason} busy={busy} onPress={report} />
        </>
      ) : (
        <>
          <T>Merci. L&apos;équipe e-team est prévenue et va regarder.</T>
          <Button label="Fermer" onPress={close} />
        </>
      )}
    </>
  );
}
