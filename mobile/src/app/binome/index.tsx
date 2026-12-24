import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Flag, MapPin } from "lucide-react-native";
import Avatar from "@/components/Avatar";
import Loading from "@/components/Loading";
import Page from "@/components/Page";
import Sheet from "@/components/Sheet";
import { Alert, Button, Card, Chip, Field, Pick, PickMany, T, Tick, wrap } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useSend } from "@/lib/useSend";

type Option = { value: string; label: string };
type Request = { id: string; firstName: string; city: string; subjectId: string; subject: string; level: string; moments: string[]; text: string };
type Mine = { subject: string; level: string; moments: string[]; text: string; status: "open" | "paused" | "removed" };
type Data = { requests: Request[]; mine: Mine | null; subjects: Option[]; levels: string[]; moments: Option[]; reasons: string[] };

/** Binôme : trouver un partenaire d'étude (hommes entre eux, femmes entre elles). */
export default function BinomeScreen() {
  const { data, error, reload } = useApi<Data>("binome");
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  const [subject, setSubject] = useState("");
  const [editing, setEditing] = useState(false);
  const [reported, setReported] = useState<Request | null>(null);
  if (!data) return <Page title="Binôme"><Loading error={error} retry={reload} /></Page>;

  const used = data.subjects.filter((s) => data.requests.some((r) => r.subjectId === s.value));
  const shown = data.requests.filter((r) => !subject || r.subjectId === subject);
  return (
    <Page title="Binôme">
      <T color={C.muted}>Étudie avec une personne de ton niveau, aux heures qui vous vont. C&apos;est gratuit.</T>
      {error ? <Alert>{error}</Alert> : null}
      <MyRequest d={data} edit={() => setEditing(true)} reload={reload} />
      {used.length > 1 ? <View style={wrap}>{used.map((s) => <Chip key={s.value} label={s.label} on={subject === s.value} onPress={() => setSubject(subject === s.value ? "" : s.value)} />)}</View> : null}
      {shown.map((r) => (
        <Card key={r.id} style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Avatar name={r.firstName} />
            <View style={{ flex: 1 }}>
              <T v="name">{r.firstName}</T>
              {r.city ? <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}><MapPin color={C.muted} size={14} /><T v="small">{r.city}</T></View> : null}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Signaler la demande de ${r.firstName}`} onPress={() => setReported(r)} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Flag color={C.muted} size={19} /></Pressable>
          </View>
          <View style={wrap}>{[r.subject, r.level, ...r.moments].map((x) => <Chip key={x} label={x} small />)}</View>
          <T>{r.text}</T>
          <Button small label="Proposer d'étudier ensemble" onPress={() => router.push({ pathname: "/ecrire/[slug]", params: { slug: r.id, binome: "1" } })} />
        </Card>
      ))}
      {shown.length ? null : <Card><T center color={C.muted}>{data.mine ? "Pas encore d'autre demande. La tienne est visible : on pourra t'écrire." : "Pas encore de demande. Publie la tienne : les autres pourront t'écrire."}</T></Card>}

      <Sheet open={editing} title="Ma demande de binôme" onClose={() => setEditing(false)}>
        {editing ? <Edit d={data} done={async () => { await reload(); setEditing(false); }} /> : null}
      </Sheet>
      <Sheet open={!!reported} title={`Signaler la demande de ${reported?.firstName ?? ""}`} onClose={() => setReported(null)}>
        {reported ? <Report r={reported} reasons={data.reasons} close={async () => { setReported(null); await reload(); }} /> : null}
      </Sheet>
    </Page>
  );
}

function MyRequest({ d, edit, reload }: { d: Data; edit: () => void; reload: () => Promise<void> }) {
  const { send, busy, error } = useSend();
  const m = d.mine;
  if (!m)
    return (
      <Card style={{ gap: 12 }}>
        <T v="h2">Dis ce que tu cherches</T>
        <T color={C.muted}>Les autres pourront t&apos;écrire dans la messagerie.</T>
        <Button label="Publier ma demande" onPress={edit} />
      </Card>
    );
  if (m.status === "removed")
    return (
      <Card style={{ gap: 12 }}>
        <T>L&apos;équipe a retiré ta demande.</T>
        <Button small kind="soft" label="Nous écrire" onPress={() => router.push("/contact")} />
      </Card>
    );
  const open = m.status === "open";
  return (
    <Card style={{ gap: 12, backgroundColor: "#ecfdf5" }}>
      <T v="label" color="#047857">{open ? "Ta demande est en ligne" : "Ta demande est en pause : personne ne la voit"}</T>
      <View style={wrap}>{[d.subjects.find((s) => s.value === m.subject)?.label ?? "", m.level, ...d.moments.filter((x) => m.moments.includes(x.value)).map((x) => x.label)].map((x) => <Chip key={x} label={x} small />)}</View>
      <T>{m.text}</T>
      {error ? <Alert>{error}</Alert> : null}
      <View style={wrap}>
        <Button small kind="soft" label="Modifier" onPress={edit} />
        <Button small kind="soft" busy={busy} label={open ? "J'ai trouvé" : "Remettre en ligne"} onPress={async () => { if (await send("binome/pause", { on: open })) await reload(); }} />
      </View>
    </Card>
  );
}

function Edit({ d, done }: { d: Data; done: () => Promise<void> }) {
  const [subject, setSubject] = useState<string | null>(d.mine?.subject ?? null);
  const [level, setLevel] = useState<string | null>(d.mine?.level ?? null);
  const [moments, setMoments] = useState(d.mine?.moments ?? []);
  const [text, setText] = useState(d.mine?.text ?? "");
  const { send, busy, error } = useSend();
  const name = useSession().home?.user.firstName;
  return (
    <>
      <T v="small">Les autres verront ton prénom{name ? ` (${name})` : ""}, ta ville si elle est dans ton profil, et ce que tu écris ici. Rien d&apos;autre.</T>
      <Pick label="Matière" value={subject} onChange={setSubject} options={d.subjects} />
      <Pick label="Mon niveau" value={level} onChange={setLevel} options={d.levels.map((l) => ({ value: l, label: l }))} />
      <PickMany label="Mes moments" value={moments} onChange={setMoments} options={d.moments} />
      <Field label="Ce que je cherche" value={text} onChangeText={setText} multiline maxLength={500} placeholder="Ex. : avancer dans Bérakhot, 3 soirs par semaine, 30 minutes." />
      {error ? <Alert>{error}</Alert> : null}
      <Button label={d.mine ? "Enregistrer" : "Publier"} busy={busy} onPress={async () => { if (await send("binome", { subject: subject ?? "", level: level ?? "", moments, text })) await done(); }} />
    </>
  );
}

function Report({ r, reasons, close }: { r: Request; reasons: string[]; close: () => void }) {
  const [reason, setReason] = useState<string | null>(null);
  const [details, setDetails] = useState("");
  const [block, setBlock] = useState(true);
  const [sent, setSent] = useState(false);
  const { send, busy, error } = useSend();
  if (sent) return <><T>Merci. L&apos;équipe e-team est prévenue et va regarder.</T><Button label="Fermer" onPress={close} /></>;
  return (
    <>
      <T color={C.muted}>{r.firstName} ne saura pas que c&apos;est toi.</T>
      <Pick label="Pourquoi ?" value={reason} onChange={setReason} options={reasons.map((x) => ({ value: x, label: x }))} />
      <Field label="Explique en quelques mots (facultatif)" value={details} onChangeText={setDetails} multiline maxLength={1000} />
      <Tick label="Bloquer aussi cette personne" on={block} onChange={setBlock} />
      {error ? <Alert>{error}</Alert> : null}
      <Button label="Envoyer le signalement" disabled={!reason} busy={busy} onPress={async () => { if (await send(`binome/${r.id}/signaler`, { reason, details, block })) setSent(true); }} />
    </>
  );
}
