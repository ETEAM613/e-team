import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { CalendarDays, CircleCheck, Clock, MessageCircle, Phone, Star, Video } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Avatar from "@/components/Avatar";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import NotifyCard from "@/components/NotifyCard";
import { Alert, Button, Card, Chip, Field, LinkText, T, wrap } from "@/components/ui";
import { cap, duration, hour, longDay } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { usePoll } from "@/lib/usePoll";
import { useSend } from "@/lib/useSend";

type Mode = "video" | "whatsapp" | "phone";
type Lesson = {
  id: string;
  startsAt: string;
  durationMin: number;
  subject: string | null;
  with: string;
  teacherSlug: string | null;
  childName: string | null;
  state: { key: string; label: string };
  open: boolean;
  modes: Mode[];
  calledBy: "whatsapp" | "phone" | null;
  canCancel: boolean;
  outcome: string | null;
  report: { minutes: number; options: { value: string; label: string }[] } | null;
  review: boolean;
};

const MODES = {
  video: { label: "Entrer en vidéo", icon: <Video color={C.white} size={20} /> },
  whatsapp: { label: "Appeler sur WhatsApp", icon: <MessageCircle color={C.ink} size={20} /> },
  phone: { label: "Appeler au téléphone", icon: <Phone color={C.ink} size={20} /> },
};

export default function LessonScreen() {
  const { id, reserve } = useLocalSearchParams<{ id: string; reserve?: string }>();
  const inset = useSafeAreaInsets();
  const { refresh } = useSession();
  const path = `cours/${encodeURIComponent(id)}`;
  const { data: l, error, reload } = useApi<Lesson>(path);
  // Le cours ouvre 10 minutes avant : l'écran se met à jour tout seul
  usePoll(reload, 20);
  const { send, busy, error: failed } = useSend();
  const [asking, setAsking] = useState(false);

  if (!l) return <View style={{ flex: 1, backgroundColor: C.surface }}><Header title="Mon cours" /><Loading error={error} retry={reload} /></View>;
  const cancelled = l.state.key === "cancelled";

  async function enter(mode: Mode) {
    if (mode === "video") return router.push({ pathname: "/salle/[id]", params: { id, avec: l!.with } });
    const r = await send<{ href: string | null }>(`${path}/entrer`, { mode });
    if (r?.href) await Linking.openURL(r.href).catch(() => {});
    reload();
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <Header title="Mon cours" />
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, paddingBottom: inset.bottom + 32, gap: 14 }}>
        {reserve && !cancelled ? <Done>C&apos;est réservé ! Un e-mail de confirmation t&apos;est envoyé.</Done> : null}
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Avatar name={l.with} slug={l.teacherSlug} size={56} />
            <View style={{ flex: 1, gap: 4, alignItems: "flex-start" }}>
              <T v="name">{l.with}</T>
              <Chip label={l.state.label} small />
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><CalendarDays color={C.brand600} size={20} /><T style={{ flex: 1, fontFamily: F.bold }}>{cap(longDay(l.startsAt))} à {hour(l.startsAt)}</T></View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><Clock color={C.brand600} size={20} /><T style={{ flex: 1 }}>{[duration(l.durationMin), l.subject, l.teacherSlug && l.childName ? `pour ${l.childName}` : null].filter(Boolean).join(" · ")}</T></View>
        </Card>

        {l.calledBy ? (
          <T center>L&apos;élève a choisi {l.calledBy === "whatsapp" ? "WhatsApp" : "le téléphone"}. Il va t&apos;appeler.</T>
        ) : l.open ? (
          l.modes.length ? (
            l.modes.map((m) => <Button key={m} label={MODES[m].label} icon={MODES[m].icon} kind={m === "video" ? "main" : "soft"} busy={busy && m !== "video"} onPress={() => enter(m)} />)
          ) : (
            <T center>L&apos;élève va lancer le cours (WhatsApp ou téléphone).</T>
          )
        ) : l.canCancel ? (
          <T center color={C.muted}>Le cours ouvre 10 minutes avant l&apos;heure.</T>
        ) : null}
        {failed ? <Alert>{failed}</Alert> : null}

        {l.canCancel ? <NotifyCard text="Un rappel 15 minutes avant ton cours." /> : null}
        {l.teacherSlug ? <Button label="Écrire à l'enseignant" kind="soft" onPress={() => router.push(`/ecrire/${l.teacherSlug}`)} /> : null}

        {l.outcome ? <Done>Tu as indiqué : {l.outcome}.</Done> : null}
        {l.report ? <Report path={path} report={l.report} reload={reload} /> : null}
        {l.review ? <Review path={path} reload={reload} /> : null}

        {l.canCancel ? (
          asking ? (
            <Card style={{ gap: 10 }}>
              <T v="h2">Annuler ce cours ?</T>
              <T color={C.muted}>{l.with} recevra un e-mail.</T>
              <Button
                label="Oui, annuler le cours"
                busy={busy}
                onPress={async () => {
                  if (!(await send(`${path}/annuler`))) return;
                  await reload();
                  refresh();
                  setAsking(false);
                }}
              />
              <Button label="Non, garder mon cours" kind="soft" onPress={() => setAsking(false)} />
            </Card>
          ) : (
            <LinkText label="Annuler ce cours" color={C.sosDark} onPress={() => setAsking(true)} />
          )
        ) : null}
      </ScrollView>
    </View>
  );
}

function Done({ children }: { children: React.ReactNode }) {
  return (
    <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 18, padding: 14, backgroundColor: "#ecfdf5" }}>
      <CircleCheck color="#047857" size={24} />
      <T color="#065f46" style={{ flex: 1, fontFamily: F.semi }}>{children}</T>
    </View>
  );
}

/** Fin du cours : ce qui s'est passé (sert aussi à régler les enseignants). */
function Report({ path, report, reload }: { path: string; report: NonNullable<Lesson["report"]>; reload: () => Promise<void> }) {
  const [outcome, setOutcome] = useState("");
  const [minutes, setMinutes] = useState<string | null>(null);
  const { send, busy, error } = useSend();
  const asksMinutes = outcome === "done" || outcome === "early";
  const value = minutes ?? String(report.minutes);
  return (
    <Card style={{ gap: 12 }}>
      <T v="h2" accessibilityRole="header">Le cours est fini ?</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="Le cours est fini ?" style={wrap}>{report.options.map((o) => <Chip key={o.value} role="radio" label={o.label} on={outcome === o.value} onPress={() => setOutcome(o.value)} />)}</View>
      {asksMinutes ? <Field label="Durée réelle, en minutes" value={value} onChangeText={(t) => setMinutes(t.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={3} /> : null}
      {error ? <Alert>{error}</Alert> : null}
      <Button label="Valider" disabled={!outcome} busy={busy} onPress={async () => { if (await send(`${path}/fin`, { outcome, minutes: Number(value) })) await reload(); }} />
    </Card>
  );
}

function Review({ path, reload }: { path: string; reload: () => Promise<void> }) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");
  const { send, busy, error } = useSend();
  return (
    <Card style={{ gap: 12 }}>
      <T v="h2" accessibilityRole="header">Ton avis</T>
      <T color={C.muted}>Seule l&apos;équipe e-team le lit. L&apos;enseignant ne le voit pas.</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="Ta note" style={{ flexDirection: "row", gap: 4 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} accessibilityRole="radio" accessibilityState={{ checked: stars === n }} aria-checked={stars === n} accessibilityLabel={`${n} étoile${n > 1 ? "s" : ""}`} onPress={() => setStars(n)} style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
            <Star size={32} color={n <= stars ? "#d97706" : "#b9b3d3"} fill={n <= stars ? "#f59e0b" : "transparent"} />
          </Pressable>
        ))}
      </View>
      {stars ? <Field label="Un mot sur le cours (facultatif)" value={comment} onChangeText={setComment} maxLength={2000} multiline style={{ minHeight: 90, paddingTop: 14, textAlignVertical: "top" }} /> : null}
      {error ? <Alert>{error}</Alert> : null}
      <Button label="Envoyer mon avis" kind="soft" disabled={!stars} busy={busy} onPress={async () => { if (await send(`${path}/avis`, { stars, comment })) await reload(); }} />
    </Card>
  );
}
