import { usePush } from "@/lib/usePush";
import { C } from "@/lib/theme";
import { Alert, Button, Card, T } from "./ui";

/** Propose les notifications au moment où elles servent. Rien ne s'affiche si elles sont déjà actives. */
export default function NotifyCard({ text }: { text: string }) {
  const { state, busy, error, toggle } = usePush();
  if (state !== "off" && state !== "refused") return null;
  return (
    <Card style={{ gap: 10 }}>
      <T v="name">Activer les notifications</T>
      <T color={C.muted}>{text} Jamais pendant Chabbat et les fêtes.</T>
      {error ? <Alert>{error}</Alert> : null}
      <Button label={state === "refused" ? "Ouvrir les réglages" : "Activer"} small kind="soft" busy={busy} onPress={() => toggle(true)} />
    </Card>
  );
}
