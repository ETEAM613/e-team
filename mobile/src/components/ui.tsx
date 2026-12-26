import { useState, type PropsWithChildren, type ReactNode, type ComponentProps, type ComponentRef, type Ref } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text as RNText, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from "react-native";
import { Check, ChevronRight, Eye, EyeOff } from "lucide-react-native";
import { C, F } from "@/lib/theme";

type Variant = "title" | "h2" | "name" | "body" | "small" | "label";

/** Texte aux polices du site. */
export function T({ v = "body", color, center, style, ...p }: TextProps & { v?: Variant; color?: string; center?: boolean }) {
  return <RNText maxFontSizeMultiplier={1.6} {...p} style={[s[v], color ? { color } : null, center ? { textAlign: "center" } : null, style]} />;
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({ label, onPress, busy, disabled, kind = "main", color: back, small, icon }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; kind?: "main" | "soft" | "white"; /** Autre couleur de fond (SOS). */ color?: string; small?: boolean; icon?: ReactNode }) {
  const color = kind === "main" ? C.white : kind === "white" ? C.sosDark : C.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!busy || !!disabled, busy: !!busy }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSmall, { backgroundColor: kind === "main" ? (back ?? C.brand600) : kind === "white" ? C.white : "#ebe6fb" }, (pressed || busy) && { opacity: 0.75 }, disabled && { opacity: 0.45 }]}
    >
      {busy ? <ActivityIndicator color={color} /> : icon}
      <RNText maxFontSizeMultiplier={1.4} style={{ color, fontFamily: F.bold, fontSize: small ? 14 : 16 }}>
        {label}
      </RNText>
    </Pressable>
  );
}

export function LinkText({ label, onPress, color = C.brand700 }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={10} style={s.link}>
      <T style={{ fontFamily: F.bold }} color={color}>
        {label}
      </T>
    </Pressable>
  );
}

export function Field({ label, error, hint, end, ...p }: TextInputProps & { label: string; error?: string; hint?: string; /** Bouton posé au bout de la case. */ end?: ReactNode; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="label">{label}</T>
      <View>
        <TextInput accessibilityLabel={label} placeholderTextColor="#8d88a8" maxFontSizeMultiplier={1.4} {...p} style={[s.input, p.multiline && s.area, error ? { borderColor: C.sos, borderWidth: 2 } : null, end ? { paddingRight: 56 } : null]} />
        {end}
      </View>
      {error ? <T v="small" color={C.sosDark}>{error}</T> : hint ? <T v="small">{hint}</T> : null}
    </View>
  );
}

/** Case « mot de passe » avec un bouton pour voir ce qu'on a tapé. */
export function PasswordField(p: ComponentProps<typeof Field>) {
  const [seen, setSeen] = useState(false);
  const Icon = seen ? EyeOff : Eye;
  const eye = (
    <Pressable accessibilityRole="button" accessibilityLabel={seen ? "Cacher le mot de passe" : "Voir le mot de passe"} onPress={() => setSeen(!seen)} style={s.eye}>
      <Icon color={C.muted} size={22} />
    </Pressable>
  );
  return <Field {...p} secureTextEntry={!seen} autoCapitalize="none" autoCorrect={false} end={eye} />;
}

/** Choix entre plusieurs réponses (une seule possible). */
export function Choice<V extends string>({ label, value, options, onChange, error }: { label: string; value: V | null; options: { value: V; label: string }[]; onChange: (v: V) => void; error?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="label">{label}</T>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", gap: 8 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onChange(o.value)}
              style={[s.choice, on && { borderColor: C.brand600, backgroundColor: C.brand50 }, !!error && !on && { borderColor: C.sos }]}
            >
              <T center style={{ fontFamily: F.bold }} color={on ? C.brand700 : C.ink}>
                {o.label}
              </T>
            </Pressable>
          );
        })}
      </View>
      {error ? <T v="small" color={C.sosDark}>{error}</T> : null}
    </View>
  );
}

/** Petite étiquette. Avec `onPress`, c'est un bouton que l'on coche. */
export function Chip({ label, on, onPress, small, role = "checkbox" }: { label: string; on?: boolean; onPress?: () => void; small?: boolean; role?: "checkbox" | "radio" | "button" }) {
  const text = <T style={{ fontFamily: F.semi, fontSize: small ? 13 : 15, lineHeight: small ? 18 : 21 }} color={on ? C.white : C.brand700}>{label}</T>;
  if (!onPress) return <View style={[s.tag, small && { paddingVertical: 3 }]}>{text}</View>;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === "button" ? undefined : { checked: !!on }}
      aria-checked={role === "button" ? undefined : !!on}
      onPress={onPress}
      style={({ pressed }) => [s.chip, on && { backgroundColor: C.brand600, borderColor: C.brand600 }, pressed && { opacity: 0.75 }]}
    >
      {text}
    </Pressable>
  );
}

export const wrap = { flexDirection: "row", flexWrap: "wrap", gap: 8 } as const;

/** Message d'erreur général, lu tout de suite par les lecteurs d'écran. */
export function Alert({ children }: PropsWithChildren) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.alert}>
      <T color={C.sosDark} style={{ fontFamily: F.semi }}>{children}</T>
    </View>
  );
}

/** Message de réussite. */
export function Done({ children }: PropsWithChildren) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.ok}>
      <T color="#047857" style={{ fontFamily: F.semi }}>{children}</T>
    </View>
  );
}

/** Case à cocher avec son texte. */
export function Tick({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={label} onPress={() => onChange(!on)} style={{ flexDirection: "row", gap: 12, alignItems: "center", minHeight: 48 }}>
      <View style={[s.tick, on && { backgroundColor: C.brand600, borderColor: C.brand600 }]}>{on ? <Check color={C.white} size={17} strokeWidth={3} /> : null}</View>
      <T style={{ flex: 1 }}>{label}</T>
    </Pressable>
  );
}

/** Une seule réponse parmi plusieurs, en étiquettes. */
export function Pick<V extends string | number>({ label, hint, value, options, onChange }: { label: string; hint?: string; value: V | null; options: readonly { value: V; label: string }[]; onChange: (v: V) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <T v="label">{label}</T>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={wrap}>{options.map((o) => <Chip key={o.value} role="radio" label={o.label} on={o.value === value} onPress={() => onChange(o.value)} />)}</View>
      {hint ? <T v="small">{hint}</T> : null}
    </View>
  );
}

/** Plusieurs réponses possibles, en étiquettes. */
export function PickMany({ label, hint, value, options, onChange }: { label: string; hint?: string; value: string[]; options: readonly { value: string; label: string }[]; onChange: (v: string[]) => void }) {
  return (
    <View style={{ gap: 8 }}>
      <T v="label">{label}</T>
      {hint ? <T v="small">{hint}</T> : null}
      <View style={wrap}>{options.map((o) => <Chip key={o.value} label={o.label} on={value.includes(o.value)} onPress={() => onChange(value.includes(o.value) ? value.filter((x) => x !== o.value) : [...value, o.value])} />)}</View>
    </View>
  );
}

/** Ligne d'un menu. */
export function Row({ icon, label, note, color = C.ink, first, onPress }: { icon: ReactNode; label: string; note?: string; color?: string; first?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }}>
      <View accessible={false}>{icon}</View>
      <T color={color} style={{ flex: 1, fontFamily: F.semi }}>{label}</T>
      {note ? <T v="small">{note}</T> : null}
      <ChevronRight color={C.muted} size={19} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: F.title, fontSize: 28, lineHeight: 33, color: C.ink, letterSpacing: -0.5 },
  h2: { fontFamily: F.title, fontSize: 19, lineHeight: 24, color: C.ink, letterSpacing: -0.3 },
  name: { fontFamily: F.bold, fontSize: 16, lineHeight: 21, color: C.ink },
  body: { fontFamily: F.medium, fontSize: 15, lineHeight: 22, color: C.ink },
  small: { fontFamily: F.medium, fontSize: 13.5, lineHeight: 19, color: C.muted },
  label: { fontFamily: F.bold, fontSize: 14, lineHeight: 19, color: C.ink },
  card: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 22, padding: 16 },
  btn: { minHeight: 52, borderRadius: 26, paddingHorizontal: 22, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  btnSmall: { minHeight: 44, paddingHorizontal: 18 },
  link: { minHeight: 44, justifyContent: "center", alignSelf: "center" },
  input: { minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: "#d8d2ee", backgroundColor: C.white, paddingHorizontal: 16, fontFamily: F.medium, fontSize: 16, color: C.ink },
  eye: { position: "absolute", top: 0, bottom: 0, right: 4, width: 48, alignItems: "center", justifyContent: "center" },
  area: { minHeight: 130, paddingTop: 14, paddingBottom: 14, textAlignVertical: "top" },
  tick: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: "#b9b1da", backgroundColor: C.white, alignItems: "center", justifyContent: "center" },
  ok: { backgroundColor: "#ecfdf5", borderRadius: 16, padding: 14 },
  choice: { flex: 1, minHeight: 52, borderRadius: 16, borderWidth: 2, borderColor: C.line, backgroundColor: C.white, alignItems: "center", justifyContent: "center", paddingHorizontal: 8, paddingVertical: 8 },
  tag: { borderRadius: 12, backgroundColor: C.brand50, paddingHorizontal: 10, paddingVertical: 5 },
  chip: { minHeight: 44, justifyContent: "center", borderRadius: 22, borderWidth: 1, borderColor: "#dcd5f5", backgroundColor: C.white, paddingHorizontal: 16 },
  alert: { backgroundColor: "#fff1f2", borderRadius: 16, padding: 14 },
});
