import { useState } from "react";
import { Pressable } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { C } from "@/lib/theme";
import { Card, T } from "./ui";

/** Question fréquente : la réponse s'ouvre quand on touche. */
export default function Question({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <Card style={{ gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 32 }}>
        <T v="name" style={{ flex: 1 }}>{q}</T>
        <Icon color={C.muted} size={20} />
      </Pressable>
      {open ? <T>{a}</T> : null}
    </Card>
  );
}
