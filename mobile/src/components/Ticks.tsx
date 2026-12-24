import { View } from "react-native";
import { Check, CheckCheck } from "lucide-react-native";
import { C } from "@/lib/theme";

export type MessageState = "sent" | "delivered" | "read";
export const TICK_LABEL = { sent: "Envoyé", delivered: "Reçu", read: "Vu" };

/** Comme sur WhatsApp : un V gris = envoyé, deux V gris = reçu, deux V bleus = vu. */
export default function Ticks({ state }: { state: MessageState }) {
  const Icon = state === "sent" ? Check : CheckCheck;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={TICK_LABEL[state]}>
      <Icon color={state === "read" ? "#0a6cff" : C.muted} size={17} strokeWidth={2.5} />
    </View>
  );
}
