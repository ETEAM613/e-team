import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "@/components/Header";
import Loading from "@/components/Loading";
import PhotoField from "@/components/PhotoField";
import { Alert, Button, Chip, Field, T, wrap } from "@/components/ui";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useSend } from "@/lib/useSend";

type Profile = { photo: string; timezone: string; city: string; phone: string; languages: string[]; choices: { countries: { value: string; label: string }[]; languages: string[] } };

export default function ProfileScreen() {
  const { data, error, reload } = useApi<Profile>("profil");
  return (
    <View style={{ flex: 1, backgroundColor: C.surface }}>
      <Header title="Mon profil" />
      {data ? <Form p={data} /> : <Loading error={error} retry={reload} />}
    </View>
  );
}

function Form({ p }: { p: Profile }) {
  const inset = useSafeAreaInsets();
  const [f, setF] = useState({ photo: p.photo, timezone: p.timezone, city: p.city, phone: p.phone, languages: p.languages });
  const [saved, setSaved] = useState(false);
  const { send, busy, error } = useSend();
  const set = (part: Partial<typeof f>) => {
    setSaved(false);
    setF((x) => ({ ...x, ...part }));
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ width: "100%", maxWidth: 600, alignSelf: "center", padding: 18, paddingTop: 8, paddingBottom: inset.bottom + 32, gap: 18 }}>
      <T color={C.muted}>Tout est facultatif, sauf le pays.</T>
      <PhotoField value={f.photo} onChange={(photo) => set({ photo })} hint="Seuls tes enseignants la voient." />
      <View style={{ gap: 8 }}>
        <T v="label">Pays où j&apos;habite</T>
        <View accessibilityRole="radiogroup" accessibilityLabel="Pays où j'habite" style={wrap}>{p.choices.countries.map((c) => <Chip key={c.value} role="radio" label={c.label} on={f.timezone === c.value} onPress={() => set({ timezone: c.value })} />)}</View>
        <T v="small">Pour bloquer Chabbat et les fêtes à la bonne heure.</T>
      </View>
      <Field label="Ville" value={f.city} onChangeText={(city) => set({ city })} maxLength={80} autoComplete="postal-address-locality" placeholder="Lyon" />
      <Field label="Téléphone" value={f.phone} onChangeText={(phone) => set({ phone })} keyboardType="phone-pad" autoComplete="tel" maxLength={25} placeholder="+33 6 12 34 56 78" hint="Seulement pour te joindre en cas de besoin. Jamais affiché." />
      <View style={{ gap: 8 }}>
        <T v="label">Les langues que je parle</T>
        <View style={wrap}>{p.choices.languages.map((l) => <Chip key={l} label={l} on={f.languages.includes(l)} onPress={() => set({ languages: f.languages.includes(l) ? f.languages.filter((x) => x !== l) : [...f.languages, l] })} />)}</View>
      </View>
      {error ? <Alert>{error}</Alert> : null}
      {saved ? <T center color="#047857" accessibilityRole="alert">C&apos;est enregistré.</T> : null}
      <Button label="Enregistrer" busy={busy} onPress={async () => setSaved(!!(await send("profil", { ...f, photo: f.photo === p.photo ? "" : f.photo })))} />
    </ScrollView>
  );
}
