import { useState } from "react";
import * as Linking from "expo-linking";
import Loading from "@/components/Loading";
import Page from "@/components/Page";
import { Alert, Button, Card, Done, Field, Pick, T } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useSend } from "@/lib/useSend";

type Contact = { subjects: string[]; whatsapp: string | null };

export default function ContactScreen() {
  const { data, error, reload } = useApi<Contact>("contact", { open: true });
  return <Page title="Nous contacter">{data ? <Form c={data} /> : <Loading error={error} retry={reload} />}</Page>;
}

function Form({ c }: { c: Contact }) {
  const { home } = useSession();
  const user = home?.user;
  const [name, setName] = useState(user ? `${user.firstName} ${user.lastName}` : "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState(c.subjects[0]);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const { send, busy, error } = useSend();
  if (sent)
    return (
      <Card style={{ gap: 14 }}>
        <Done>Ton message est envoyé. L&apos;équipe te répond par e-mail.</Done>
        <Button kind="soft" label="Écrire un autre message" onPress={() => { setMessage(""); setSent(false); }} />
      </Card>
    );
  return (
    <>
      <T color={C.muted}>Une question, un conseil pour choisir ton enseignant ? Écris-nous.</T>
      {c.whatsapp ? <Button kind="soft" label="Écrire sur WhatsApp" onPress={() => Linking.openURL(c.whatsapp!)} /> : null}
      <Pick label="Sujet" value={subject} onChange={setSubject} options={c.subjects.map((s) => ({ value: s, label: s }))} />
      <Field label="Ton message" value={message} onChangeText={setMessage} multiline maxLength={5000} />
      <Field label="Ton nom" value={name} onChangeText={setName} maxLength={120} autoComplete="name" />
      <Field label="E-mail" value={email} onChangeText={setEmail} maxLength={190} inputMode="email" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
      <Field label="Téléphone (facultatif)" value={phone} onChangeText={setPhone} maxLength={30} keyboardType="phone-pad" autoComplete="tel" />
      {error ? <Alert>{error}</Alert> : null}
      <Button label="Envoyer" busy={busy} onPress={async () => setSent(!!(await send("contact", { name, email, phone, subject, message })))} />
    </>
  );
}
