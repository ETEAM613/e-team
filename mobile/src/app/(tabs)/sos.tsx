import { useEffect, useRef, useState, type PropsWithChildren } from "react";
import { ActivityIndicator, ScrollView, Switch, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Linking from "expo-linking";
import { router, useIsFocused } from "expo-router";
import { Zap } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Loading from "@/components/Loading";
import NotifyCard from "@/components/NotifyCard";
import { Alert, Button, Card, Choice, Field, LinkText, T } from "@/components/ui";
import { SITE } from "@/lib/api";
import { duration, hour } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useAwake } from "@/lib/useAwake";
import { usePoll } from "@/lib/usePoll";
import { useSend } from "@/lib/useSend";

type Student = {
  role: "student";
  teachers: number;
  minutes: number;
  current: { id: string; subject: string; durationMin: number; endsAt: string } | null;
  accepted: { lessonId: string; name: string } | null;
  block: { message: string; path: string | null } | null;
};
type Teacher = { role: "teacher"; approved: boolean; on: boolean; requests: { id: string; name: string; subject: string; durationMin: number; at: string }[] };

export default function Sos() {
  const { data, error, reload } = useApi<Student | Teacher>("sos");
  usePoll(reload, 5);
  if (!data) return <Page><Loading error={error} retry={reload} /></Page>;
  return data.role === "teacher" ? <TeacherSos data={data} reload={reload} /> : <StudentSos data={data} reload={reload} />;
}

function Page({ children }: PropsWithChildren) {
  const inset = useSafeAreaInsets();
  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets style={{ backgroundColor: C.surface }} contentContainerStyle={{ paddingBottom: 40 }}>
      <LinearGradient colors={[C.sos, C.orange]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingTop: inset.top + 20, paddingBottom: 46, paddingHorizontal: 20, gap: 8 }}>
        <Zap color={C.white} fill={C.white} size={34} />
        <T v="title" color={C.white} accessibilityRole="header">Un cours maintenant</T>
      </LinearGradient>
      <View style={{ marginTop: -26, paddingHorizontal: 18, gap: 14, width: "100%", maxWidth: 600, alignSelf: "center" }}>{children}</View>
    </ScrollView>
  );
}

function StudentSos({ data, reload }: { data: Student; reload: () => Promise<void> }) {
  const [minutes, setMinutes] = useState<"30" | "60">("30");
  const [subject, setSubject] = useState("");
  const { send, busy, error } = useSend();
  const focused = useIsFocused();

  // Un enseignant accepte pendant que l'élève attend ici : le cours s'ouvre tout seul
  const waiting = useRef(false);
  const lessonId = data.accepted?.lessonId;
  const open = !!data.current;
  useEffect(() => {
    if (open) waiting.current = true;
    else if (waiting.current && focused) {
      waiting.current = false;
      if (lessonId) router.push(`/cours/${lessonId}`);
    }
  }, [open, lessonId, focused]);

  if (data.current) {
    const { id, durationMin, subject: about, endsAt } = data.current;
    return (
      <Page>
        <Awake />
        <Card style={{ gap: 14 }}>
          <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <ActivityIndicator color={C.sos} />
            <T v="h2" style={{ flex: 1 }}>On cherche un enseignant</T>
          </View>
          <T>{[duration(durationMin), about].filter(Boolean).join(" · ")}</T>
          <T color={C.muted}>
            {data.teachers ? `${data.teachers} enseignant${data.teachers > 1 ? "s sont prévenus" : " est prévenu"}. ` : "Aucun enseignant n'est disponible pour l'instant. "}
            Reste ici : le cours s&apos;ouvre dès que l&apos;un d&apos;eux accepte. Ta demande dure jusqu&apos;à {hour(endsAt)}.
          </T>
          {error ? <Alert>{error}</Alert> : null}
          <Button
            label="Annuler ma demande"
            kind="soft"
            busy={busy}
            onPress={async () => {
              waiting.current = false;
              if (await send(`sos/${id}/annuler`)) await reload();
            }}
          />
        </Card>
        <NotifyCard text="Pour être prévenu si tu quittes l'application." />
      </Page>
    );
  }
  return (
    <Page>
      {data.accepted ? (
        <Card style={{ gap: 12 }}>
          <T v="h2">{data.accepted.name} a accepté</T>
          <Button label="Voir mon cours" onPress={() => router.push(`/cours/${data.accepted!.lessonId}`)} />
        </Card>
      ) : null}
      <Card style={{ gap: 16 }}>
        {data.block ? (
          <>
            <T>{data.block.message}</T>
            {data.block.path ? <Button label="Continuer sur e-team.fr" onPress={() => Linking.openURL(SITE + data.block!.path)} /> : null}
          </>
        ) : (
          <>
            <T color={C.muted}>Sans rendez-vous. Le premier enseignant disponible commence le cours avec toi.</T>
            <Choice label="Durée du cours" value={minutes} onChange={setMinutes} options={[{ value: "30", label: "30 min" }, { value: "60", label: "1 heure" }]} />
            <Field label="Ce que tu veux étudier (facultatif)" value={subject} onChangeText={setSubject} maxLength={300} placeholder="La Paracha de la semaine" />
            {error ? <Alert>{error}</Alert> : null}
            <Button
              label="Demander un cours"
              color={C.sos}
              busy={busy}
              icon={<Zap color={C.white} fill={C.white} size={18} />}
              onPress={async () => {
                if (await send("sos", { duration: Number(minutes), subject })) setSubject("");
                await reload();
              }}
            />
            <T v="small" center>{data.teachers ? `${data.teachers} enseignant${data.teachers > 1 ? "s" : ""} disponible${data.teachers > 1 ? "s" : ""} maintenant` : "Aucun enseignant disponible maintenant. Tu peux aussi réserver un cours."}</T>
            {data.teachers ? null : <LinkText label="Réserver un cours" onPress={() => router.navigate("/trouver")} />}
          </>
        )}
      </Card>
    </Page>
  );
}

/** L'écran reste allumé pendant l'attente. */
function Awake() {
  useAwake("sos");
  return null;
}

function TeacherSos({ data, reload }: { data: Teacher; reload: () => Promise<void> }) {
  const { refresh } = useSession();
  const { send, busy, error } = useSend();
  const [taking, setTaking] = useState("");
  return (
    <Page>
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <T v="name" style={{ flex: 1 }}>Je réponds aux SOS</T>
          <Switch
            accessibilityLabel="Je réponds aux SOS"
            value={data.on}
            disabled={busy}
            trackColor={{ true: C.sos, false: "#c9c3e0" }}
            thumbColor={C.white}
            onValueChange={async (on) => {
              if (await send("sos/participation", { on })) await reload();
            }}
          />
        </View>
        <T color={C.muted}>{data.approved ? "Un élève veut un cours tout de suite : le premier enseignant qui accepte le donne." : "Tu recevras les demandes quand ton profil sera validé."}</T>
      </Card>
      {error ? <Alert>{error}</Alert> : null}
      {data.requests.map((r) => (
        <Card key={r.id} style={{ gap: 12, borderColor: C.sos }}>
          <T v="h2">{r.name} veut un cours maintenant</T>
          <T>{[duration(r.durationMin), r.subject].filter(Boolean).join(" · ")}</T>
          <Button
            label="Je donne ce cours"
            color={C.sos}
            busy={taking === r.id}
            disabled={!!taking && taking !== r.id}
            onPress={async () => {
              setTaking(r.id);
              const ok = await send<{ lessonId: string }>(`sos/${r.id}/accepter`);
              setTaking("");
              await reload();
              refresh();
              if (ok) router.push(`/cours/${ok.lessonId}`);
            }}
          />
        </Card>
      ))}
      {data.on && data.approved && !data.requests.length ? <T center color={C.muted} style={{ paddingVertical: 20 }}>Pas de demande en ce moment.</T> : null}
      {data.on ? <NotifyCard text="Pour être prévenu dès qu'un élève demande un cours." /> : null}
    </Page>
  );
}
