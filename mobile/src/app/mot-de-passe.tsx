import { useState } from "react";
import AuthPage from "@/components/AuthPage";
import { Alert, Button, Card, Field, T } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { router } from "expo-router";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (busy) return;
    if (!email.trim()) return setError("Indique ton adresse e-mail.");
    setBusy(true);
    setError("");
    try {
      await api("mot-de-passe", { body: { email } });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Un problème est survenu. Réessaie.");
    }
    setBusy(false);
  }

  if (sent)
    return (
      <AuthPage title="Regarde tes e-mails">
        <Card style={{ gap: 8 }}>
          <T>Si un compte existe avec cette adresse, tu vas recevoir un lien pour choisir un nouveau mot de passe. Il est valable 1 heure.</T>
          <T v="small">Rien reçu ? Regarde aussi dans les indésirables.</T>
        </Card>
        <Button label="Revenir à la connexion" onPress={() => router.replace("/connexion")} />
      </AuthPage>
    );
  return (
    <AuthPage title="Mot de passe oublié" intro="On t'envoie un lien par e-mail pour en choisir un nouveau.">
      <Field label="E-mail" value={email} onChangeText={setEmail} inputMode="email" autoCapitalize="none" autoCorrect={false} autoComplete="email" returnKeyType="send" onSubmitEditing={submit} />
      {error ? <Alert>{error}</Alert> : null}
      <Button label="Recevoir le lien" busy={busy} onPress={submit} />
    </AuthPage>
  );
}
