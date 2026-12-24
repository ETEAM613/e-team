import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Check } from "lucide-react-native";
import Loading from "@/components/Loading";
import Page from "@/components/Page";
import PhotoField from "@/components/PhotoField";
import SubjectPicker, { type Catalog } from "@/components/SubjectPicker";
import { Alert, Button, Card, Choice, Done, Field, Pick, PickMany, T } from "@/components/ui";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useSend } from "@/lib/useSend";

type Option = { value: string; label: string };
type Profile = { name: string; photo: string; bio: string; timezone: string; subjects: string[]; languages: string[]; levels: string[]; kids: boolean; callModes: string[]; phone: string };
type Sheet = {
  status: "draft" | "pending" | "approved" | "rejected";
  note: string | null;
  slug: string | null;
  done: { profile: boolean; hours: boolean };
  gender: "homme" | "femme";
  minBio: number;
  profile: Profile;
  choices: { catalogs: Catalog[]; countries: Option[]; languages: string[]; levels: string[]; callModes: Option[] };
};

const STATUS = {
  draft: ["Pas encore envoyée", "Remplis ta fiche, puis envoie-la à l'équipe."],
  pending: ["En cours de vérification", "L'équipe regarde ta fiche. Tu seras prévenu par e-mail."],
  approved: ["Ta fiche est en ligne", "Les élèves peuvent la voir."],
  rejected: ["À corriger", "Change ce qu'il faut, puis renvoie ta fiche."],
} as const;
const SAVED = { updated: "C'est enregistré.", sent: "Ta fiche est envoyée. L'équipe la vérifie avant de la mettre en ligne.", draft: "Ton brouillon est enregistré." };
const asOptions = (list: string[]) => list.map((v) => ({ value: v, label: v }));

/** Fiche de l'enseignant : ce que les élèves voient, et son état. */
export default function TeacherSheet() {
  const { data, error, reload } = useApi<Sheet>("ma-fiche");
  return <Page title="Ma fiche">{data ? <Form s={data} reload={reload} /> : <Loading error={error} retry={reload} />}</Page>;
}

function Step({ done, label, action }: { done: boolean; label: string; action?: { label: string; go: () => void } }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
      <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: done ? "#047857" : C.line, backgroundColor: done ? "#047857" : C.white }}>{done ? <Check color={C.white} size={14} strokeWidth={3} /> : null}</View>
      <T style={{ flex: 1 }} accessibilityLabel={`${label}, ${done ? "fait" : "à faire"}`}>{label}</T>
      {action ? <Button small kind="soft" label={action.label} onPress={action.go} /> : null}
    </View>
  );
}

function Form({ s, reload }: { s: Sheet; reload: () => Promise<void> }) {
  const { refresh } = useSession();
  const [f, setF] = useState(s.profile);
  const [done, setDone] = useState("");
  const [sending, setSending] = useState<"submit" | "draft" | null>(null);
  const { send, busy, error } = useSend();
  const set = (part: Partial<Profile>) => {
    setDone("");
    setF((x) => ({ ...x, ...part }));
  };
  const online = s.status === "approved";
  const missing = Math.max(0, s.minBio - f.bio.trim().length);
  // Les matières pour enfants n'apparaissent que si l'enseignant en prend
  const catalogs = s.choices.catalogs.filter((c) => c.id !== "enfant" || f.kids);

  const save = async (submit: boolean) => {
    setDone("");
    setSending(submit ? "submit" : "draft");
    const visible = new Set(catalogs.flatMap((c) => c.subjects.map((x) => x.id)));
    // La photo ne repart que si elle a changé
    const r = await send<{ state: keyof typeof SAVED }>("ma-fiche", { ...f, subjects: f.subjects.filter((t) => visible.has(t.split("|")[0])), photo: f.photo === s.profile.photo ? "" : f.photo, submit });
    setSending(null);
    if (!r) return;
    setDone(SAVED[r.state]);
    await reload();
    refresh();
  };

  return (
    <>
      <Card style={{ gap: 8 }}>
        <T v="h2">{STATUS[s.status][0]}</T>
        <T color={C.muted}>{STATUS[s.status][1]}</T>
        {s.note ? <Alert>Message de l&apos;équipe : {s.note}</Alert> : null}
        {online ? (
          s.slug ? <Button small kind="soft" label="Voir ma fiche" onPress={() => router.push({ pathname: "/enseignant/[slug]", params: { slug: s.slug! } })} /> : null
        ) : (
          <>
            <Step done={s.done.profile} label="Photo, présentation, matières" />
            <Step done={s.done.hours} label="Mes horaires" action={s.slug ? { label: "Remplir", go: () => router.push("/horaires") } : undefined} />
            <Step done={s.status === "pending"} label="Fiche envoyée à l'équipe" />
          </>
        )}
      </Card>

      <Card style={{ gap: 18 }}>
        <PhotoField value={f.photo} onChange={(photo) => set({ photo })} hint="Visage de face et bien visible, tenue correcte." />
        <Field label="Prénom et nom" value={f.name} onChangeText={(name) => set({ name })} maxLength={120} autoCapitalize="words" hint={s.gender === "homme" ? "« Rav » est ajouté devant." : undefined} />
        <View style={{ gap: 8 }}>
          <Field label="Ta présentation" value={f.bio} onChangeText={(bio) => set({ bio })} multiline maxLength={3000} placeholder="Je suis… Je propose… Avec moi, l'élève…" />
          <T v="small">{missing ? `Encore ${missing} caractère${missing > 1 ? "s" : ""}. ` : ""}Les élèves la lisent pour te choisir : ton parcours, ce que tu proposes, ta façon d&apos;enseigner.</T>
        </View>
      </Card>

      <Card style={{ gap: 18 }}>
        <Choice label="J'enseigne aussi aux enfants" value={f.kids ? "oui" : "non"} onChange={(v) => set({ kids: v === "oui" })} options={[{ value: "oui", label: "Oui" }, { value: "non", label: "Non" }]} />
        <PickMany label="Langues" value={f.languages} onChange={(languages) => set({ languages })} options={asOptions(s.choices.languages)} />
        <PickMany label="Niveaux" value={f.levels} onChange={(levels) => set({ levels })} options={asOptions(s.choices.levels)} />
      </Card>

      <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>Mes matières</T>
      <SubjectPicker catalogs={catalogs} value={f.subjects} onChange={(subjects) => set({ subjects })} />

      <Card style={{ gap: 18 }}>
        <PickMany label="Comment fais-tu cours ?" value={f.callModes} onChange={(callModes) => set({ callModes })} options={s.choices.callModes} />
        {f.callModes.some((m) => m !== "video") ? <Field label="Numéro WhatsApp ou téléphone" value={f.phone} onChangeText={(phone) => set({ phone })} keyboardType="phone-pad" maxLength={20} placeholder="+33612345678" hint="Avec l'indicatif du pays. L'élève le voit seulement au moment du cours." /> : null}
        <Pick label="Pays où j'habite" hint="Pour tes horaires, Chabbat et les fêtes. Jamais affiché." value={f.timezone} onChange={(timezone) => set({ timezone })} options={s.choices.countries} />
      </Card>

      {error ? <Alert>{error}</Alert> : null}
      {done ? <Done>{done}</Done> : null}
      <Button label={online ? "Enregistrer" : "Envoyer à l'équipe"} busy={busy && sending === "submit"} disabled={busy && sending === "draft"} onPress={() => save(true)} />
      {online ? null : <Button kind="soft" label="Enregistrer le brouillon" busy={busy && sending === "draft"} disabled={busy && sending === "submit"} onPress={() => save(false)} />}
    </>
  );
}
