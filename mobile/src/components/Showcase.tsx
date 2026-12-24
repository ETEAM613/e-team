import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Check, ChevronRight, HeartHandshake, MessageCircleQuestionMark, Star, TrendingUp, Users } from "lucide-react-native";
import { openPath } from "@/lib/links";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { LiveCard, type LiveSummary } from "./Lists";
import Question from "./Question";
import TeacherCard, { type TeacherSummary } from "./TeacherCard";
import { Button, Card, LinkText, T } from "./ui";

type Data = { teachers: TeacherSummary[]; live: LiveSummary | null; figures: { v: string; l: string }[]; faq: { q: string; a: string }[] };

const STEPS = [
  ["Explore", "Regarde les enseignants et les cours librement, même sans compte."],
  ["Réserve", "Crée ton compte avec ton e-mail, puis choisis un jour et une heure."],
  ["Étudie", "Tes débuts sont financés par nos donateurs, avec l'enseignant de ton choix."],
  ["Choisis", "Parraine l'étude d'un autre élève, ou fais-toi parrainer si tu en as besoin."],
];
const VALUES = [
  [MessageCircleQuestionMark, "Poser ses questions", "Chaque question reçoit sa réponse."],
  [HeartHandshake, "Exprimer ses doutes", "Un espace de confiance, sans jugement."],
  [Star, "Une réponse personnalisée", "Un enseignant qui te connaît."],
  [TrendingUp, "Échanger et progresser", "Un suivi régulier pour avancer vraiment."],
] as const;
const TILES = [[C.brand600, C.white], ["#db2777", C.white], ["#0f766e", C.white], ["#fde68a", C.ink]];

const Title = ({ children }: { children: ReactNode }) => <T v="h2" accessibilityRole="header" style={{ marginTop: 10 }}>{children}</T>;

/** Le reste de la page d'accueil du site : binôme, étapes, parrainage, dons, valeurs, questions. Pour tous, avec ou sans compte. */
export default function Showcase() {
  const { token, home } = useSession();
  const guest = !token;
  const { data } = useApi<Data>("vitrine", { open: true });
  const join = () => router.push("/inscription");
  const teacher = home?.user.role === "enseignant";
  return (
    <>
      {data?.live ? (
        <>
          <Title>En direct, gratuit</Title>
          <LiveCard l={data.live} />
          <LinkText label="Tous les cours en direct" onPress={() => router.push("/direct")} />
        </>
      ) : null}
      {data?.teachers.length ? (
        <>
          <Title>Des enseignants vérifiés</Title>
          {data.teachers.map((t) => <TeacherCard key={t.slug} t={t} />)}
          <LinkText label="Tous les enseignants" onPress={() => openPath("/enseignants")} />
        </>
      ) : null}

      <Pressable accessibilityRole="button" onPress={() => (guest ? join() : router.push("/binome"))} style={({ pressed }) => pressed && { opacity: 0.8 }}>
        <LinearGradient colors={["#0f9d6b", "#0f766e"]} style={{ borderRadius: 22, padding: 16, flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Users color={C.white} size={26} />
          <View style={{ flex: 1 }}>
            <T v="name" color={C.white}>Trouver un binôme</T>
            <T v="small" color={C.white}>Étudie avec quelqu&apos;un de ton niveau. Gratuit.</T>
          </View>
          <ChevronRight color={C.white} size={20} />
        </LinearGradient>
      </Pressable>

      <Title>Comment ça marche</Title>
      <Card style={{ gap: 14 }}>
        {STEPS.map(([t, d], i) => (
          <View key={t} style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.brand50, alignItems: "center", justifyContent: "center" }}><T color={C.brand700} maxFontSizeMultiplier={1.2} style={{ fontFamily: F.bold }}>{i + 1}</T></View>
            <View style={{ flex: 1 }}><T v="name">{t}</T><T color={C.muted}>{d}</T></View>
          </View>
        ))}
        <LinkText label="En savoir plus" onPress={() => openPath("/comment-ca-marche")} />
      </Card>

      <Title>Personne ne reste sans étudier</Title>
      <Card style={{ gap: 10 }}>
        <T v="name">Je parraine</T>
        <T color={C.muted}>Tu étudies, et tu fais étudier un autre élève.</T>
        <Ticks list={["5 niveaux, d'Argent à Diamant Prestige", "Un don selon tes heures vraiment étudiées", "Reçu fiscal (CERFA) pour les dons en euros"]} />
      </Card>
      <Card style={{ gap: 10 }}>
        <T v="name">Je me fais parrainer</T>
        <T color={C.muted}>Le manque de moyens ne doit jamais empêcher d&apos;étudier.</T>
        <Ticks list={["Demande confidentielle", "Justificatif ou simple appel si besoin", "Heures d'étude offertes par la cagnotte"]} />
      </Card>
      {home?.user.role === "eleve" ? <Button kind="soft" label="Mon engagement" onPress={() => router.push("/engagement")} /> : null}

      <Title>100 % des dons vont aux élèves</Title>
      {data ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {data.figures.map((f, i) => (
            <View key={f.l} style={{ flexGrow: 1, flexBasis: "46%", borderRadius: 22, padding: 16, backgroundColor: TILES[i][0] }}>
              <T v="title" color={TILES[i][1]}>{f.v}</T>
              <T v="small" color={TILES[i][1]}>{f.l}</T>
            </View>
          ))}
        </View>
      ) : null}
      <Button label="Faire un don" onPress={() => router.push("/don")} />
      <LinkText label="Voir où vont les dons" onPress={() => router.push("/transparence")} />

      <LinearGradient colors={["#3a1fb8", C.ink]} style={{ borderRadius: 22, padding: 18, gap: 14 }}>
        <T v="h2" color={C.white} accessibilityRole="header">Étudier la Torah, l&apos;intérioriser, la vivre</T>
        {VALUES.map(([Icon, t, d]) => (
          <View key={t} style={{ flexDirection: "row", gap: 12 }}>
            <Icon color="#fcd34d" size={22} />
            <View style={{ flex: 1 }}><T v="name" color={C.white}>{t}</T><T v="small" color="rgba(255,255,255,0.85)">{d}</T></View>
          </View>
        ))}
        <Button kind="soft" small label="Qui sommes-nous ?" onPress={() => openPath("/a-propos")} />
      </LinearGradient>

      {data?.faq.length ? <Title>Questions fréquentes</Title> : null}
      {data?.faq.map((f) => <Question key={f.q} {...f} />)}
      <LinkText label="Une autre question ? Écris-nous" onPress={() => router.push("/contact")} />

      {teacher ? null : (
        <Card style={{ gap: 10 }}>
          <T v="h2">Tu enseignes la Torah ?</T>
          <T color={C.muted}>Rejoins e-team : réservations, rappels et cours en vidéo sont gérés pour toi.</T>
          <Button kind="soft" label="Devenir enseignant" onPress={() => openPath("/devenir-enseignant")} />
        </Card>
      )}
    </>
  );
}

function Ticks({ list }: { list: string[] }) {
  return list.map((x) => (
    <View key={x} style={{ flexDirection: "row", gap: 8 }}>
      <Check color="#047857" size={18} strokeWidth={3} style={{ marginTop: 2 }} />
      <T style={{ flex: 1 }}>{x}</T>
    </View>
  ));
}
