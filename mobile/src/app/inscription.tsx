import { useState } from "react";
import { Pressable, View } from "react-native";
import { getCalendars } from "expo-localization";
import { router } from "expo-router";
import { Check } from "lucide-react-native";
import AuthPage from "@/components/AuthPage";
import { Alert, Button, Choice, Field, LinkText, T } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { openPath } from "@/lib/links";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

type Errors = Partial<Record<"role" | "gender" | "firstName" | "lastName" | "email" | "password" | "sos" | "terms", string>>;

export default function Signup() {
  const { signIn } = useSession();
  const [role, setRole] = useState<"eleve" | "enseignant">("eleve");
  const [gender, setGender] = useState<"homme" | "femme" | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sos, setSos] = useState<"oui" | "non" | null>(null);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const teacher = role === "enseignant";

  async function submit() {
    if (busy) return;
    const e: Errors = {};
    if (!gender) e.gender = "Choisis une réponse.";
    if (!firstName.trim()) e.firstName = "Indique ton prénom.";
    if (!lastName.trim()) e.lastName = "Indique ton nom.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) e.email = "Cette adresse e-mail n'est pas complète.";
    if (password.length < 8) e.password = "Il faut au moins 8 caractères.";
    if (teacher && !sos) e.sos = "Choisis une réponse.";
    if (!terms) e.terms = "Il faut accepter les conditions pour créer un compte.";
    setErrors(e);
    if (Object.keys(e).length) return setError("Il manque quelque chose : regarde les cases en rouge.");
    setBusy(true);
    setError("");
    try {
      const tz = getCalendars()[0]?.timeZone ?? "";
      const { token } = await api<{ token: string }>("inscription", { body: { role, gender, firstName, lastName, email, password, sos: teacher ? sos : undefined, terms, video: true, tz } });
      await signIn(token);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        if (err.field) setErrors({ [err.field]: err.message });
      } else setError("Un problème est survenu. Réessaie.");
      setBusy(false);
    }
  }

  return (
    <AuthPage title="Créer mon compte" intro="Gratuit, en moins d'une minute.">
      <Choice label="Je veux" value={role} onChange={setRole} options={[{ value: "eleve", label: "Étudier" }, { value: "enseignant", label: "Enseigner" }]} />
      <Choice label="Je suis" value={gender} onChange={setGender} error={errors.gender} options={[{ value: "homme", label: "Un homme" }, { value: "femme", label: "Une femme" }]} />
      <Field label="Prénom" value={firstName} onChangeText={setFirstName} error={errors.firstName} autoComplete="given-name" textContentType="givenName" autoCapitalize="words" />
      <Field label="Nom" value={lastName} onChangeText={setLastName} error={errors.lastName} autoComplete="family-name" textContentType="familyName" autoCapitalize="words" />
      <Field label="E-mail" value={email} onChangeText={setEmail} error={errors.email} inputMode="email" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" />
      <Field label="Mot de passe" value={password} onChangeText={setPassword} error={errors.password} hint="8 caractères minimum" secureTextEntry autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
      {teacher ? (
        <View style={{ gap: 6 }}>
          <Choice label="Donner aussi des cours immédiats (SOS) ?" value={sos} onChange={setSos} error={errors.sos} options={[{ value: "oui", label: "Oui" }, { value: "non", label: "Non merci" }]} />
          <T v="small">Quand un élève veut un cours tout de suite, tu es prévenu. Tu peux changer d&apos;avis à tout moment.</T>
        </View>
      ) : null}

      <View style={{ gap: 4 }}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: terms }} accessibilityLabel="J'accepte les conditions générales et la politique de confidentialité, dont le suivi des cours vidéo par l'équipe, pour la sécurité" onPress={() => setTerms(!terms)} style={{ flexDirection: "row", gap: 12, alignItems: "center", minHeight: 48 }}>
          <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: errors.terms && !terms ? C.sos : terms ? C.brand600 : "#b9b1da", backgroundColor: terms ? C.brand600 : C.white, alignItems: "center", justifyContent: "center" }}>
            {terms ? <Check color={C.white} size={17} strokeWidth={3} /> : null}
          </View>
          <T style={{ flex: 1 }}>J&apos;accepte les conditions générales et la politique de confidentialité d&apos;e-team (dont le suivi des cours vidéo par l&apos;équipe, pour la sécurité).</T>
        </Pressable>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 18 }}>
          <LinkText label="Lire les conditions" onPress={() => openPath("/conditions")} />
          <LinkText label="Lire la confidentialité" onPress={() => openPath("/confidentialite")} />
        </View>
        {errors.terms && !terms ? <T v="small" color={C.sosDark}>{errors.terms}</T> : null}
      </View>

      {error ? <Alert>{error}</Alert> : null}
      <Button label={busy ? "Création…" : "Créer mon compte"} busy={busy} onPress={submit} />
      {teacher ? <T v="small" center>L&apos;équipe vérifie chaque profil d&apos;enseignant avant de le mettre en ligne.</T> : null}
      <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6 }}>
        <T style={{ fontFamily: F.medium }} color={C.muted}>Déjà un compte ?</T>
        <LinkText label="Connexion" onPress={() => router.replace("/connexion")} />
      </View>
    </AuthPage>
  );
}
