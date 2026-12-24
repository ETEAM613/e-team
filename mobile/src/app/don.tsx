import { useState } from "react";
import { Pressable, View } from "react-native";
import Loading from "@/components/Loading";
import Page from "@/components/Page";
import TaxFields, { taxForm, type TaxChoices, type TaxInfo } from "@/components/TaxFields";
import { Alert, Button, Card, Choice, Field, Pick, T, Tick } from "@/components/ui";
import { openPayment } from "@/lib/links";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useSend } from "@/lib/useSend";

type Currency = "eur" | "usd" | "ils";
type Gift = TaxChoices & {
  funds: { id: string; title: string; description: string; progress: { percent: number; raised: string; goal: string } | null }[];
  currency: Currency;
  currencies: { value: Currency; label: string; symbol: string; hourRate: number; half: string; presets: { value: number; label: string; hours: string }[] }[];
  name: string;
  email: string;
  tax: TaxInfo | null;
};

export default function GiftScreen() {
  const { data, error, reload } = useApi<Gift>("don");
  return <Page title="Faire un don">{data ? <Form g={data} /> : <Loading error={error} retry={reload} />}</Page>;
}

function Form({ g }: { g: Gift }) {
  const [currency, setCurrency] = useState(g.currency);
  const [fund, setFund] = useState(g.funds[0]?.id ?? "");
  const [when, setWhen] = useState<"once" | "monthly">("once");
  const [preset, setPreset] = useState(1);
  const [custom, setCustom] = useState("");
  const [name, setName] = useState(g.name);
  const [email, setEmail] = useState(g.email);
  const [anonymous, setAnonymous] = useState(false);
  const [receipt, setReceipt] = useState(true);
  const [first, ...last] = g.name.split(" ");
  const [tax, setTax] = useState(() => taxForm(g.tax, first, last.join(" ")));
  const { send, busy, error } = useSend();

  const c = g.currencies.find((x) => x.value === currency) ?? g.currencies[0];
  const amount = custom ? Number(custom.replace(",", ".")) || 0 : c.presets[preset].value;
  const halves = Math.floor(amount / (c.hourRate / 2));
  const offered = halves >= 2 ? `${Math.floor(halves / 2)} h${halves % 2 ? " 30" : ""}` : "30 min";
  const monthly = when === "monthly";

  return (
    <>
      <T color={C.muted}>Chaque heure d&apos;étude est financée par des donateurs. Ton don fait étudier un élève qui n&apos;en a pas les moyens.</T>
      {g.funds.map((f) => (
        <Pressable key={f.id} accessibilityRole="radio" accessibilityState={{ checked: fund === f.id }} aria-checked={fund === f.id} onPress={() => setFund(f.id)}>
          <Card style={{ gap: 8, borderWidth: 2, borderColor: fund === f.id ? C.brand600 : C.line }}>
            <T v="name">{f.title}</T>
            <T color={C.muted}>{f.description}</T>
            {f.progress ? (
              <>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: C.brand50, overflow: "hidden" }}><View style={{ width: `${f.progress.percent}%`, height: 8, backgroundColor: C.brand600 }} /></View>
                <T v="small">{f.progress.raised} reçus, objectif {f.progress.goal}</T>
              </>
            ) : null}
          </Card>
        </Pressable>
      ))}
      <Choice label="Je donne" value={when} onChange={setWhen} options={[{ value: "once", label: "Une fois" }, { value: "monthly", label: "Chaque mois" }]} />
      <Pick label="Monnaie" value={currency} onChange={(v) => { setCurrency(v); setCustom(""); }} options={g.currencies.map((x) => ({ value: x.value, label: `${x.symbol} ${x.label}` }))} />
      <Pick label="Montant" value={custom ? null : preset} onChange={(i) => { setPreset(i); setCustom(""); }} options={c.presets.map((p, i) => ({ value: i, label: `${p.label} · ${p.hours}` }))} />
      <Field label={`Autre montant (${c.symbol})`} value={custom} onChangeText={(t) => setCustom(t.replace(/[^\d.,]/g, ""))} keyboardType="decimal-pad" maxLength={9} />
      {halves ? <T style={{ fontSize: 16 }}>Ton don offre {offered} d&apos;étude{monthly ? " chaque mois" : ""}.</T> : null}

      <Field label="Nom" value={name} onChangeText={setName} maxLength={160} autoComplete="name" />
      <Field label="E-mail (pour le reçu)" value={email} onChangeText={setEmail} maxLength={190} inputMode="email" autoCapitalize="none" autoCorrect={false} autoComplete="email" />
      <Tick label="Rester anonyme" on={anonymous} onChange={setAnonymous} />
      {currency === "eur" ? (
        <>
          <Tick label="Je veux un reçu fiscal (réduction d'impôt)" on={receipt} onChange={setReceipt} />
          {receipt ? <Card><TaxFields value={tax} onChange={setTax} choices={g} /></Card> : null}
        </>
      ) : (
        <T v="small">Le reçu fiscal français existe seulement pour les dons en euros.</T>
      )}
      {error ? <Alert>{error}</Alert> : null}
      <Button
        label={monthly ? "Donner chaque mois" : "Donner"}
        busy={busy}
        disabled={amount <= 0}
        onPress={async () => {
          const r = await send<{ url: string }>("don", { ...tax, amount, monthly: monthly ? "1" : "0", currency, fund, name, email, anonymous: anonymous ? "on" : "", want_receipt: receipt ? "1" : "0" });
          if (r) await openPayment(r.url, true);
        }}
      />
      <T v="small" center>Le paiement se fait sur la page sécurisée de Stripe.{monthly ? " Tu peux arrêter à tout moment, en nous écrivant." : ""}</T>
    </>
  );
}
