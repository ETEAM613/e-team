import { useState } from "react";
import { Pressable, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import Loading from "@/components/Loading";
import Page from "@/components/Page";
import Rich from "@/components/Rich";
import { Button, Card, T } from "@/components/ui";
import { openPath } from "@/lib/links";
import { C } from "@/lib/theme";
import { useApi } from "@/lib/useApi";

type Block =
  | { h2: string }
  | { p: string }
  | { list: string[] }
  | { steps: { t: string; d: string }[] }
  | { faq: { q: string; a: string }[] }
  | { button: { label: string; to: string } };

/** Pages d'information et textes légaux : écrits sur le site, affichés ici. */
export default function Infos() {
  const { page } = useLocalSearchParams<{ page: string }>();
  const { data, error, reload } = useApi<{ title: string; updated?: string; blocks: Block[] }>(`textes/${encodeURIComponent(page)}`, { open: true });
  return (
    <Page title={data?.title ?? ""}>
      {data ? (
        <>
          {data.updated ? <T v="small">Dernière mise à jour : {data.updated}</T> : null}
          {data.blocks.map((b, i) => <Show key={i} b={b} />)}
        </>
      ) : (
        <Loading error={error} retry={reload} />
      )}
    </Page>
  );
}

function Show({ b }: { b: Block }) {
  if ("h2" in b) return <T v="h2" accessibilityRole="header" style={{ marginTop: 12 }}>{b.h2}</T>;
  if ("p" in b) return <Rich text={b.p} />;
  if ("button" in b) return <Button label={b.button.label} onPress={() => openPath(b.button.to)} />;
  if ("faq" in b) return <>{b.faq.map((x) => <Question key={x.q} {...x} />)}</>;
  if ("steps" in b)
    return (
      <>
        {b.steps.map((x) => (
          <Card key={x.t} style={{ gap: 4 }}>
            <T v="name">{x.t}</T>
            <T color={C.muted}>{x.d}</T>
          </Card>
        ))}
      </>
    );
  return (
    <View style={{ gap: 8 }}>
      {b.list.map((x) => (
        <View key={x} style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, marginTop: 8, backgroundColor: C.brand600 }} />
          <View style={{ flex: 1 }}><Rich text={x} /></View>
        </View>
      ))}
    </View>
  );
}

function Question({ q, a }: { q: string; a: string }) {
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
