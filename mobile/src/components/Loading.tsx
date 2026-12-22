import { ActivityIndicator, View } from "react-native";
import { C } from "@/lib/theme";
import { Alert, Button } from "./ui";

/** Attente, ou message avec « Réessayer » si le chargement a échoué. */
export default function Loading({ error, retry }: { error?: string; retry: () => void }) {
  return (
    <View style={{ padding: 24, gap: 14 }}>
      {error ? (
        <>
          <Alert>{error}</Alert>
          <Button label="Réessayer" small onPress={retry} />
        </>
      ) : (
        <ActivityIndicator color={C.brand600} accessibilityLabel="Chargement" />
      )}
    </View>
  );
}
