import { useCallback, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Loading from "@/components/Loading";
import Page from "@/components/Page";
import TaxFields, { taxForm, type TaxChoices, type TaxInfo } from "@/components/TaxFields";
import { Alert, Button, Card, Choice, Done, Field, LinkText, Pick, T } from "@/components/ui";
import { openReceipt } from "@/lib/receipt";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import type { Pay } from "@/lib/pay";
import { useApi } from "@/lib/useApi";
import { usePay } from "@/lib/usePay";
import { useSend } from "@/lib/useSend";

type Currency = "eur" | "usd" | "ils";
type Option = { value: string; label: string };
type Gift = { id: string; at: string; label: string; amount: string; status: "paid" | "failed" | "pending"; receipt: { number: string; path: string } | null };
type Engagement = {
  engagement: "none" | "sponsor" | "waiting" | "sponsored";
  firstDone: boolean;
  block: { code: string; message: string } | null;
  sponsor: { level: number; name: string; studied: string; offered: string; amount: string; hourRate: string; card: string | null; failed: { id: string; amount: string; period: string | null; error: string | null } | null } | null;
  sponsored: { granted: string; used: string; left: string } | null;
  hasCard: boolean;
  cycle: string;
  currency: Currency;
  donations: Gift[];
  showTax: boolean;
  tax: TaxInfo | null;
  choices: TaxChoices & {
    tiers: { level: number; name: string; desc: string; offered: Record<Currency, string> }[];
    currencies: { value: Currency; label: string; symbol: string; hour: string }[];
    cycles: (Option & { desc: string })[];
    situations: Option[];
  };
};

const STATUS = { paid: "Reçu, merci", failed: "Pas passé", pending: "En cours" };

/** « Mon engagement » : parrainer un élève, ou se faire parrainer. */
export default function EngagementScreen() {
  const { data, error, reload } = useApi<Engagement>("engagement");
  const [receiptError, setReceiptError] = useState("");
  useFocusEffect(
    useCallback(() => {
      reload();
      // Au retour de la page Stripe, même fermée à la main
      const sub = AppState.addEventListener("change", (s) => s === "active" && reload());
      return () => sub.remove();
    }, [reload]),
  );
  return (
    <Page title="Mon engagement">
      {!data ? (
        <Loading error={error} retry={reload} />
      ) : (
        <>
          {error ? <Alert>{error}</Alert> : null}
          <T color={C.muted}>Les cours sont financés par des donateurs. Tu choisis : faire étudier un autre élève, ou te faire parrainer.</T>
          {data.sponsor ? <Sponsor e={data} s={data.sponsor} reload={reload} /> : null}
          {data.engagement === "waiting" ? <Done>Ta demande de parrainage est en cours d&apos;étude. L&apos;équipe te répond vite.</Done> : null}
          {data.sponsored ? (
            <Card style={{ gap: 12 }}>
              <T v="h2">Tu es parrainé</T>
              <Line label="Heures offertes" value={data.sponsored.granted} />
              <Line label="Utilisées" value={data.sponsored.used} />
              <Line label="Restantes" value={data.sponsored.left} />
              <Button label="Réserver un cours" onPress={() => router.navigate("/trouver")} />
            </Card>
          ) : (
            <Choose key={data.engagement} e={data} reload={reload} />
          )}
          {data.donations.length ? (
            <Card style={{ gap: 14 }}>
              <T v="h2" accessibilityRole="header">Mes dons</T>
              {receiptError ? <Alert>{receiptError}</Alert> : null}
              {data.donations.map((d) => (
                <View key={d.id} style={{ gap: 2, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 }}>
                  <Line label={d.label} value={d.amount} />
                  <T v="small" color={d.status === "failed" ? C.sosDark : C.muted}>{new Date(d.at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })} · {STATUS[d.status]}</T>
                  {d.receipt ? <View style={{ alignItems: "flex-start" }}><LinkText label={`Reçu fiscal ${d.receipt.number}`} onPress={() => openReceipt(d.receipt!.number, d.receipt!.path).catch(() => setReceiptError("Le reçu n'a pas pu s'ouvrir. Réessaie dans un instant."))} /></View> : null}
                </View>
              ))}
            </Card>
          ) : null}
          {data.showTax ? <Receipts e={data} /> : null}
        </>
      )}
    </Page>
  );
}

/** Accord donné en enregistrant sa carte (le même que sur la page Stripe du site). */
function Mandate({ hour }: { hour: string }) {
  return <T v="small">En enregistrant ta carte, tu autorises l&apos;association à prélever tes dons selon tes heures étudiées ({hour} de l&apos;heure × ton niveau), au rythme choisi. Rien n&apos;est débité aujourd&apos;hui. Tu peux changer de carte ou arrêter à tout moment. Stripe garde la carte : e-team ne voit jamais ton numéro.</T>;
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
      <T style={{ flex: 1 }}>{label}</T>
      <T v="name">{value}</T>
    </View>
  );
}

function Sponsor({ e, s, reload }: { e: Engagement; s: NonNullable<Engagement["sponsor"]>; reload: () => Promise<void> }) {
  const { pay, busy: paying, error: payError } = usePay();
  const { send, error } = useSend();
  const change = async (part: { cycle?: string; currency?: string }) => {
    if (await send("engagement/reglages", part)) await reload();
  };
  return (
    <>
      <Card style={{ gap: 12 }}>
        <T v="h2">Tu es parrain, niveau {s.name}</T>
        <Line label="Étudié ce mois-ci" value={s.studied} />
        <Line label="Tu offres" value={s.offered} />
        <Line label="Ton don pour ce mois" value={s.amount} />
        <T v="small">{s.hourRate} par heure d&apos;étude. Les cours de tes enfants comptent aussi.</T>
      </Card>
      <Card style={{ gap: 12 }}>
        <T v="h2" accessibilityRole="header">Ma carte bancaire</T>
        <T>{s.card ?? "Aucune carte enregistrée. Il en faut une pour réserver ; rien n'est débité maintenant."}</T>
        {s.failed ? (
          <>
            <Alert>Le don de {s.failed.amount}{s.failed.period ? ` (${s.failed.period})` : ""} n&apos;est pas passé.{s.failed.error ? ` ${s.failed.error}` : ""}</Alert>
            <Button label="Régler ce don" busy={paying} onPress={() => pay("engagement/confirmer", { id: s.failed!.id }, { kind: "confirme", button: `Régler ${s.failed!.amount}` })} />
          </>
        ) : null}
        <Button kind={s.card ? "soft" : "main"} label={s.card ? "Changer de carte" : "Enregistrer ma carte"} busy={paying} onPress={() => pay("engagement/carte", {}, { kind: "carte", button: "Enregistrer ma carte" })} />
        {payError ? <Alert>{payError}</Alert> : null}
        <Mandate hour={s.hourRate} />
      </Card>
      <Card style={{ gap: 16 }}>
        <Pick label="Quand suis-je prélevé ?" hint={e.choices.cycles.find((c) => c.value === e.cycle)?.desc} value={e.cycle} options={e.choices.cycles} onChange={(cycle) => change({ cycle })} />
        <Pick label="Monnaie" value={e.currency} options={e.choices.currencies.map((c) => ({ value: c.value, label: `${c.symbol} ${c.label}` }))} onChange={(currency) => change({ currency })} />
        {error ? <Alert>{error}</Alert> : null}
      </Card>
    </>
  );
}

function Choose({ e, reload }: { e: Engagement; reload: () => Promise<void> }) {
  const sponsor = e.engagement === "sponsor";
  const { refresh } = useSession();
  const [mode, setMode] = useState<"sponsor" | "request">(e.engagement === "waiting" ? "request" : "sponsor");
  const [tier, setTier] = useState(e.sponsor?.level ?? 1);
  const [currency, setCurrency] = useState(e.currency);
  const [cycle, setCycle] = useState(e.cycle);
  const [situation, setSituation] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [done, setDone] = useState("");
  const { send, busy, error } = useSend();
  const { pay, busy: paying, error: payError } = usePay();
  const cur = sponsor ? e.currency : currency;

  const after = async (text: string) => {
    setDone(text);
    await reload();
    refresh();
  };
  return (
    <Card style={{ gap: 16 }}>
      <T v="h2" accessibilityRole="header">{sponsor ? "Changer mon choix" : "Mon choix"}</T>
      {e.engagement === "none" && !e.firstDone ? <T color={C.muted}>Rien ne presse : tu peux choisir après ton premier cours.</T> : null}
      <Choice label="Je veux" value={mode} onChange={setMode} options={[{ value: "sponsor", label: sponsor ? "Rester parrain" : "Parrainer" }, { value: "request", label: "Me faire parrainer" }]} />
      {mode === "sponsor" ? (
        <>
          <T>J&apos;étudie, et je fais étudier un autre élève. Je suis prélevé seulement selon mes heures vraiment étudiées.</T>
          {sponsor ? null : <Pick label="Je suis prélevé en" value={currency} onChange={setCurrency} options={e.choices.currencies.map((c) => ({ value: c.value, label: `${c.symbol} ${c.label}` }))} />}
          <View accessibilityRole="radiogroup" accessibilityLabel="Niveau" style={{ gap: 8 }}>
            {e.choices.tiers.map((t) => {
              const on = t.level === tier;
              return (
                <Pressable key={t.level} accessibilityRole="radio" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => setTier(t.level)} style={{ borderRadius: 16, borderWidth: 2, borderColor: on ? C.brand600 : C.line, backgroundColor: on ? C.brand50 : C.white, padding: 14, gap: 2 }}>
                  <T v="name">{t.name} ×{t.level}</T>
                  <T v="small">1 h étudiée = {t.offered[cur]} offerts</T>
                </Pressable>
              );
            })}
          </View>
          {sponsor ? null : <Pick label="Quand être prélevé ?" hint={e.choices.cycles.find((c) => c.value === cycle)?.desc} value={cycle} options={e.choices.cycles} onChange={setCycle} />}
          <T v="small">Chaque versement est un don à l&apos;association, avec reçu fiscal pour les dons en euros.</T>
          {sponsor || e.hasCard ? null : <Mandate hour={e.choices.currencies.find((c) => c.value === cur)?.hour ?? ""} />}
          {payError ? <Alert>{payError}</Alert> : null}
          {done ? <Done>{done}</Done> : null}
          <Button
            label={sponsor ? "Changer de niveau" : e.hasCard ? "Devenir parrain" : "Devenir parrain et enregistrer ma carte"}
            busy={paying}
            onPress={async () => {
              setDone("");
              const r = await pay<Pay & { tier: string }>("engagement/parrain", sponsor ? { tier } : { tier, currency, cycle }, { kind: "carte", button: "Enregistrer ma carte" });
              if (!r) return void reload();
              await after(`C'est noté : tu es parrain, niveau ${r.tier}.`);
            }}
          />
        </>
      ) : (
        <>
          <T>Tu es étudiant ou tu n&apos;as pas les moyens ? L&apos;équipe étudie ta demande en toute confidentialité et peut t&apos;offrir des heures d&apos;étude.</T>
          <Pick label="Ma situation" value={situation} onChange={setSituation} options={e.choices.situations} />
          <Field label="Quelques mots sur ta situation" value={message} onChangeText={setMessage} multiline maxLength={2000} />
          <Field label="Téléphone (obligatoire)" hint="L'équipe t'appelle pour ta demande." value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" maxLength={25} />
          {error ? <Alert>{error}</Alert> : null}
          {done ? <Done>{done}</Done> : null}
          <Button
            label="Envoyer ma demande"
            busy={busy}
            onPress={async () => {
              setDone("");
              if (await send("engagement/demande", { situation: situation ?? "", message, phone })) await after("Ta demande est envoyée.");
            }}
          />
        </>
      )}
    </Card>
  );
}

function Receipts({ e }: { e: Engagement }) {
  const { home } = useSession();
  const [form, setForm] = useState(() => taxForm(e.tax, home?.user.firstName, home?.user.lastName));
  const [open, setOpen] = useState(!e.tax);
  const [done, setDone] = useState("");
  const { send, busy, error } = useSend();
  return (
    <Card style={{ gap: 14 }}>
      <T v="h2" accessibilityRole="header">Mes reçus fiscaux</T>
      <T color={C.muted}>{e.tax ? "Tes reçus arrivent par e-mail après chaque don en euros." : "Donne une fois ton adresse : tes reçus arriveront ensuite par e-mail après chaque don en euros."}</T>
      {done ? <Done>{done}</Done> : null}
      {open ? (
        <>
          <TaxFields value={form} onChange={setForm} choices={e.choices} />
          {error ? <Alert>{error}</Alert> : null}
          <Button
            label="Enregistrer"
            busy={busy}
            onPress={async () => {
              const r = await send<{ sent: number }>("engagement/coordonnees", form);
              if (!r) return;
              setOpen(false);
              setDone(r.sent ? "C'est enregistré, et tes reçus viennent de partir par e-mail." : "C'est enregistré.");
            }}
          />
        </>
      ) : (
        <Button small kind="soft" label="Changer mes coordonnées" onPress={() => { setDone(""); setOpen(true); }} />
      )}
    </Card>
  );
}
