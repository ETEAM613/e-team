import { type ComponentRef, useRef, useState } from "react";
import { type TextInput, View } from "react-native";
import { router } from "expo-router";
import AuthPage from "@/components/AuthPage";
import { Alert, Button, Field, LinkText } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function Login() {
  const { signIn } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pw = useRef<ComponentRef<typeof TextInput>>(null);

  async function submit() {
    if (busy) return;
    if (!email.trim() || !password) return setError("Indique ton e-mail et ton mot de passe.");
    setBusy(true);
    setError("");
    try {
      await signIn((await api<{ token: string }>("connexion", { body: { email, password } })).token);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Un problème est survenu. Réessaie.");
      setBusy(false);
    }
  }

  return (
    <AuthPage title="Connexion" intro="Le même compte que sur le site e-team.fr.">
      <Field label="E-mail" value={email} onChangeText={setEmail} inputMode="email" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => pw.current?.focus()} />
      <Field ref={pw} label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={submit} />
      {error ? <Alert>{error}</Alert> : null}
      <Button label={busy ? "Connexion…" : "Me connecter"} busy={busy} onPress={submit} />
      <View>
        <LinkText label="Mot de passe oublié ?" onPress={() => router.push("/mot-de-passe")} />
        <LinkText label="Créer un compte" onPress={() => router.replace("/inscription")} />
      </View>
    </AuthPage>
  );
}
