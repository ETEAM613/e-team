import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import Page from "@/components/Page";
import { Alert, Button, Card, Done, T } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

type Result = { done: boolean; amount?: string | null; monthly?: boolean };

const THANKS: Record<string, (r: Result) => string> = {
  carte: () => "Ta carte est enregistrée. Aucun montant n'a été débité.",
  confirme: () => "Merci, ton don est réglé. Tu peux de nouveau réserver.",
  merci: (r) => `Merci ! Ton don${r.amount ? ` de ${r.amount}` : ""}${r.monthly ? " par mois" : ""} est bien reçu. Un e-mail de confirmation t'est envoyé.`,
};

/** Résultat d'un paiement : fait dans l'application, ou retour de la page Stripe (lien eteam://retour). */
export default function Back() {
  const { kind = "", id = "" } = useLocalSearchParams<{ kind?: string; id?: string }>();
  const { token, refresh } = useSession();
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const paid = !!THANKS[kind] && !!id;

  const check = useCallback(async () => {
    setError("");
    try {
      setResult(await api<Result>("retour", { token, body: { kind, id } }));
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Un problème est survenu. Réessaie.");
    }
  }, [token, kind, id, refresh]);

  useEffect(() => {
    // Ferme la fenêtre de paiement restée ouverte (iPhone)
    WebBrowser.dismissBrowser?.()?.catch?.(() => {});
  }, []);
  useEffect(() => {
    // Lecture du résultat dès l'arrivée sur l'écran
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (paid) check();
  }, [paid, check]);

  const next = kind === "merci" ? () => router.replace("/") : () => router.replace("/engagement");
  return (
    <Page title={kind === "merci" ? "Mon don" : "Mon engagement"}>
      <Card style={{ gap: 14 }}>
        {!paid ? (
          <T>Aucun paiement n&apos;a été fait.</T>
        ) : error ? (
          <>
            <Alert>{error}</Alert>
            <Button small label="Réessayer" onPress={check} />
          </>
        ) : !result ? (
          <ActivityIndicator color={C.brand600} accessibilityLabel="Vérification" />
        ) : result.done ? (
          <Done>{THANKS[kind](result)}</Done>
        ) : (
          <T>{kind === "merci" ? "Ton don est en cours de validation par ta banque. Tu recevras un e-mail dès qu'il sera confirmé." : "Ce n'est pas encore confirmé. Regarde de nouveau dans quelques minutes."}</T>
        )}
        <Button kind="soft" label={kind === "merci" || !paid ? "Retour à l'accueil" : "Voir mon engagement"} onPress={paid ? next : () => router.replace("/")} />
      </Card>
    </Page>
  );
}
