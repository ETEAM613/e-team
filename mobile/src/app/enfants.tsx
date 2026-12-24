import { useCallback, useState } from "react";
import { ScrollView, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Hero from "@/components/Hero";
import { LessonCard, type LessonSummary } from "@/components/Lists";
import Loading from "@/components/Loading";
import Sheet from "@/components/Sheet";
import TeacherCard, { type TeacherSummary } from "@/components/TeacherCard";
import { Alert, Button, Card, Chip, Choice, Field, LinkText, T, wrap } from "@/components/ui";
import { when } from "@/lib/dates";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { useSend } from "@/lib/useSend";

type Gender = "garcon" | "fille";
type Child = { id: string; firstName: string; age: number; gender: Gender; level: string; next: LessonSummary | null };
type Kids = { children: Child[]; levels: string[]; subjects: { id: string; label: string }[]; teachers: (TeacherSummary & { accepts: Gender[]; subjectIds: string[] })[] };

/** Espace Enfants, géré par le parent : l'enfant n'a pas de compte à lui. */
export default function KidsScreen() {
  const { data, error, reload } = useApi<Kids>("enfants", { open: true });
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  const { token } = useSession();
  const [picked, setPicked] = useState("");
  const [subject, setSubject] = useState("");
  const [sheet, setSheet] = useState<"add" | "remove" | null>(null);
  const { send, busy, error: failed, setError } = useSend();

  const child = data?.children.find((c) => c.id === picked) ?? data?.children[0];
  const teachers = (data?.teachers ?? []).filter((t) => (!child || t.accepts.includes(child.gender)) && (!subject || t.subjectIds.includes(subject)));

  return (
    <ScrollView style={{ backgroundColor: C.surface }} contentContainerStyle={{ paddingBottom: 40 }}>
      <Hero tag="Géré par les parents" title="Espace Enfants" text="Lecture, Paracha, Bar et Bat Mitsva : un enseignant adapté à chaque enfant." colors={["#fcd34d", "#fdba74"]} ink={C.ink} />
      <View style={{ marginTop: -26, paddingHorizontal: 18, gap: 14, width: "100%", maxWidth: 600, alignSelf: "center" }}>
        {!data ? (
          <Card><Loading error={error} retry={reload} /></Card>
        ) : (
          <>
            <Card style={{ gap: 12 }}>
              {error ? <Alert>{error}</Alert> : null}
              {child ? (
                <>
                  <View accessibilityRole="radiogroup" accessibilityLabel="Enfant" style={wrap}>
                    {data.children.map((c) => <Chip key={c.id} role="radio" label={c.firstName} on={c.id === child.id} onPress={() => setPicked(c.id)} />)}
                    <Chip role="button" label="+ Ajouter" onPress={() => setSheet("add")} />
                  </View>
                  <T v="small">{child.gender === "garcon" ? "Garçon" : "Fille"} · {child.age} ans · {child.level}</T>
                  <LinkText label={`Retirer ${child.firstName}`} color={C.sosDark} onPress={() => { setError(""); setSheet("remove"); }} />
                </>
              ) : (
                <>
                  <T v="h2">Ajoute ton enfant</T>
                  <T color={C.muted}>Tu pourras ensuite réserver ses cours avec un enseignant adapté.</T>
                  <Button label={token ? "Ajouter un enfant" : "Créer mon compte"} onPress={() => (token ? setSheet("add") : router.push("/inscription"))} />
                </>
              )}
            </Card>
            {child?.next ? <LessonCard l={child.next} title={`Prochain cours de ${child.firstName} · ${when(child.next.startsAt)}`} /> : null}
            <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>{child ? `Que veut apprendre ${child.firstName} ?` : "Que veut-il apprendre ?"}</T>
            <View style={wrap}>{data.subjects.map((s) => <Chip key={s.id} label={s.label} on={subject === s.id} onPress={() => setSubject(subject === s.id ? "" : s.id)} />)}</View>
            <T v="h2" accessibilityRole="header" style={{ marginTop: 8 }}>Enseignants pour enfants</T>
            {teachers.map((t) => <TeacherCard key={t.slug} t={t} child={child?.id} />)}
            {teachers.length ? null : (
              <Card style={{ gap: 12 }}>
                <T color={C.muted}>{subject ? "Personne pour cette matière pour l'instant." : "Pas encore d'enseignant pour ton enfant. Reviens dans quelques jours."}</T>
                {subject ? <Button small kind="soft" label="Voir toutes les matières" onPress={() => setSubject("")} /> : null}
              </Card>
            )}
          </>
        )}
      </View>
      <Sheet open={sheet === "add"} title="Ajouter un enfant" onClose={() => setSheet(null)}>
        {sheet === "add" ? (
          <AddChild
            levels={data?.levels ?? []}
            done={async (id) => {
              await reload();
              setPicked(id);
              setSheet(null);
            }}
          />
        ) : null}
      </Sheet>
      <Sheet open={sheet === "remove"} title={`Retirer ${child?.firstName ?? ""} ?`} onClose={() => setSheet(null)}>
        <T>{child?.next ? "Son prochain cours reste réservé : pense à l'annuler si besoin." : "Tu pourras l'ajouter de nouveau plus tard."}</T>
        {failed ? <Alert>{failed}</Alert> : null}
        <Button
          label="Oui, retirer"
          busy={busy}
          onPress={async () => {
            if (!child || !(await send(`enfants/${child.id}/retirer`))) return;
            await reload();
            setSheet(null);
          }}
        />
        <Button label="Non" kind="soft" onPress={() => setSheet(null)} />
      </Sheet>
    </ScrollView>
  );
}

function AddChild({ levels, done }: { levels: string[]; done: (id: string) => Promise<void> }) {
  const [firstName, setFirstName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<Gender | null>(null);
  const [level, setLevel] = useState("Débutant");
  const { send, busy, error } = useSend();
  return (
    <>
      <Field label="Prénom" value={firstName} onChangeText={setFirstName} maxLength={80} autoCapitalize="words" />
      <Field label="Âge" hint="Entre 3 et 17 ans" value={age} onChangeText={(t) => setAge(t.replace(/\D/g, ""))} keyboardType="number-pad" maxLength={2} />
      <Choice label="C'est" value={gender} onChange={setGender} options={[{ value: "garcon", label: "Un garçon" }, { value: "fille", label: "Une fille" }]} />
      <T v="label">Niveau</T>
      <View accessibilityRole="radiogroup" accessibilityLabel="Niveau" style={wrap}>{levels.map((l) => <Chip key={l} role="radio" label={l} on={level === l} onPress={() => setLevel(l)} />)}</View>
      {error ? <Alert>{error}</Alert> : null}
      <Button
        label="Ajouter"
        busy={busy}
        disabled={!firstName.trim() || !age || !gender}
        onPress={async () => {
          const r = await send<{ id: string }>("enfants", { firstName, age: Number(age), gender, level });
          if (r) await done(r.id);
        }}
      />
    </>
  );
}
