import { useState } from "react";
import { Pressable, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import { CircleCheck } from "lucide-react-native";
import Figures, { type Figure } from "@/components/Figures";
import Loading from "@/components/Loading";
import Page from "@/components/Page";
import TaxFields, { taxForm, type TaxChoices, type TaxInfo } from "@/components/TaxFields";
import { Alert, Button, Card, Choice, Field, Pick, T, Tick } from "@/components/ui";
import { FUND_ART, fundKind } from "@/lib/fundArt";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { usePay } from "@/lib/usePay";

type Currency = "eur" | "usd" | "ils";
type Gift = TaxChoices & {
  funds: { id: string; title: string; description: string }[];
  figures?: Figure[];
  dedications?: { value: string; label: string }[];
  currency: Currency;
  currencies: { value: Currency; label: string; symbol: string; hourRate: number; half: string; presets: { value: number; label: string; hours: string }[] }[];
  name: string;
  email: string;
  tax: TaxInfo | null;
};

const isTablet = (title: string) => /tablette/i.test(title);
const COLORS = [
  ["#db2777", "#e11d48", "#ea580c"],
  ["#6d4aff", "#4520c9", "#312e81"],
  ["#0f8a7e", "#0e7490", "#0369a1"],
] as const;

export default function GiftScreen() {
  const { data, error, reload } = useApi<Gift>("don", { open: true });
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
  const [dedicationKind, setDedicationKind] = useState("ame");
  const [dedication, setDedication] = useState("");
  const [receipt, setReceipt] = useState(true);
  const [first, ...last] = g.name.split(" ");
  const [tax, setTax] = useState(() => taxForm(g.tax, first, last.join(" ")));
  const { pay, busy, error } = usePay();

  const c = g.currencies.find((x) => x.value === currency) ?? g.currencies[0];
  const amount = custom ? Number(custom.replace(",", ".")) || 0 : c.presets[preset].value;
  const halves = Math.floor(amount / (c.hourRate / 2));
  const offered = halves >= 2 ? `${Math.floor(halves / 2)} h${halves % 2 ? " 30" : ""}` : "30 min";
  const tablet = isTablet(g.funds.find((f) => f.id === fund)?.title ?? "");
  const monthly = when === "monthly";

  return (
    <>
      <T color={C.muted}>Chaque heure d&apos;étude est financée par des donateurs. Ton don fait étudier un élève qui n&apos;en a pas les moyens.</T>
      {g.figures ? <Figures figures={g.figures} /> : null}
      <Choice label="Je donne" value={when} onChange={setWhen} options={[{ value: "once", label: "Une fois" }, { value: "monthly", label: "Chaque mois" }]} />
      <Pick label="Monnaie" value={currency} onChange={(v) => { setCurrency(v); setCustom(""); }} options={g.currencies.map((x) => ({ value: x.value, label: `${x.symbol} ${x.label}` }))} />
      <Pick label="Montant" value={custom ? null : preset} onChange={(i) => { setPreset(i); setCustom(""); }} options={c.presets.map((p, i) => ({ value: i, label: `${p.label} · ${p.hours}` }))} />
      <Field label={`Autre montant (${c.symbol})`} value={custom} onChangeText={(t) => setCustom(t.replace(/[^\d.,]/g, ""))} keyboardType="decimal-pad" maxLength={9} />
      <LinearGradient colors={["#fef3c7", "#fed7aa"]} style={{ borderRadius: 24, padding: 18, gap: 12 }}>
        <T v="h2" accessibilityRole="header">Dédier mon don</T>
        <T v="small" color={C.ink}>Si tu le souhaites : pour qui, ou pourquoi, offres-tu cette étude ?</T>
        <Pick label="Dédicace" value={dedicationKind} onChange={setDedicationKind} options={g.dedications ?? []} />
        <Field label="Ton petit mot" value={dedication} onChangeText={setDedication} maxLength={300} multiline placeholder={dedicationKind === "autre" ? "Ton petit mot" : "Son nom, et un petit mot si tu veux"} />
      </LinearGradient>
      {g.funds.length ? <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>Mon don est pour</T> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {g.funds.map((f, i) => {
          const on = fund === f.id;
          return (
            <Pressable key={f.id} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={f.title} onPress={() => setFund(f.id)} style={{ flexGrow: 1, flexBasis: "46%" }}>
              <LinearGradient colors={COLORS[i % COLORS.length]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, gap: 8, borderRadius: 22, padding: 12, borderWidth: 4, borderColor: on ? C.ink : "transparent" }}>
                <SvgXml xml={FUND_ART[fundKind(f.title)]} width="100%" height={88} />
                <T v="name" center color={C.white}>{f.title}</T>
                {on ? <View style={{ position: "absolute", right: 8, top: 8, borderRadius: 14, backgroundColor: "#047857" }}><CircleCheck color={C.white} size={26} /></View> : null}
              </LinearGradient>
            </Pressable>
          );
        })}
      </View>
      {g.funds.map((f) => (fund === f.id ? <T key={f.id} color={C.muted}>{f.description}</T> : null))}
      {halves && !tablet ? (
        <LinearGradient colors={["#5a33f0", "#312e81"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 20, padding: 18 }}>
          <T v="h2" color={C.white}>Ton don offre {offered} d&apos;étude{monthly ? " chaque mois" : ""}.</T>
        </LinearGradient>
      ) : null}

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
        onPress={() =>
          pay("don", { ...tax, amount, monthly: monthly ? "1" : "0", currency, fund, dedication, dedication_kind: dedicationKind, name, email, anonymous: anonymous ? "on" : "", want_receipt: receipt ? "1" : "0" }, { kind: "merci", button: monthly ? "Donner chaque mois" : "Donner", email })
        }
      />
      <T v="small" center>Paiement sécurisé par Stripe : e-team ne voit jamais ton numéro de carte.{monthly ? " Tu peux arrêter à tout moment, en nous écrivant." : ""}</T>
    </>
  );
}
