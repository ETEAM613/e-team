import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { CalendarCheck, ChevronRight, CircleCheck, Compass, Gift, HandCoins, HeartHandshake, MessageCircleQuestionMark, Star, TrendingUp, Users } from "lucide-react-native";
import { openPath } from "@/lib/links";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { useApi } from "@/lib/useApi";
import { LiveCard, type LiveSummary } from "./Lists";
import Figures, { type Figure } from "./Figures";
import Question from "./Question";
import TeacherCard, { type TeacherSummary } from "./TeacherCard";
import { Button, Card, LinkText, T } from "./ui";

type Data = { teachers: TeacherSummary[]; live: LiveSummary | null; figures: Figure[]; faq: { q: string; a: string }[] };

const STEPS = [
  { Icon: Compass, t: "Explore", d: "Parcours les enseignants et les cours librement, sans créer de compte.", c: ["#6d4aff", "#4f46e5"] },
  { Icon: CalendarCheck, t: "Réserve", d: "Inscription rapide avec ton e-mail et un mot de passe.", c: ["#0ea5e9", "#2563eb"] },
  { Icon: Gift, t: "Étudie", d: "Tes débuts sont financés par nos donateurs, avec l'enseignant de ton choix.", c: ["#ec4899", "#f43f5e"] },
  { Icon: HandCoins, t: "Ton choix", d: "Parraine l'étude d'un autre élève, ou fais-toi parrainer si tu en as besoin.", c: ["#fbbf24", "#f97316"] },
] as const;
const VALUES = [
  [MessageCircleQuestionMark, "Poser ses questions", "Chaque question reçoit sa réponse."],
  [HeartHandshake, "Exprimer ses doutes", "Un espace de confiance, sans jugement."],
  [Star, "Une réponse personnalisée", "Un enseignant qui te connaît."],
  [TrendingUp, "Échanger et progresser", "Un suivi régulier pour avancer vraiment."],
] as const;

const Title = ({ children }: { children: ReactNode }) => <T v="h2" accessibilityRole="header" style={{ marginTop: 10 }}>{children}</T>;

/** Le reste de la page d'accueil du site : binôme, étapes, parrainage, dons, valeurs, questions. Pour tous, avec ou sans compte. */
/** Même texte que sur l'accueil du site : la Torah reçue en direct, du maître à l'élève. */
function LivingTorah() {
  const soft = "rgba(255,255,255,0.86)";
  return (
    <LinearGradient colors={["#2b1f7a", "#1a1436", "#5a1846"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 24, gap: 18, marginTop: 8 }}>
      <T v="small" color="#fcd34d">La Torah vivante</T>
      <T accessibilityRole="header" color={C.white} style={{ fontFamily: F.title, fontSize: 28, lineHeight: 34 }}>
        La Torah n&apos;est pas un savoir que l&apos;on consulte. <T color="#f9a8d4" style={{ fontFamily: F.title, fontSize: 28, lineHeight: 34 }}>C&apos;est une parole que l&apos;on reçoit.</T>
      </T>
      <View>
        <T v="h2" color={C.white}>Un livre instruit.</T>
        <T v="h2" color={C.white}>Une vidéo explique.</T>
        <T v="h2" color="#fcd34d">Seul un maître transmet.</T>
      </View>
      <T color={soft}>Entre le maître et l&apos;élève passe ce qu&apos;aucun enregistrement ne garde : un regard, un silence, une question qui en éveille une autre.</T>
      <T color={soft}>C&apos;est dans cette rencontre que la Torah prend vie. Et c&apos;est là qu&apos;elle devient la tienne.</T>
      <T v="small" color="rgba(255,255,255,0.75)">« Moché reçut la Torah au Sinaï et la transmit à Yehochoua… » Pirkei Avot 1, 1</T>
    </LinearGradient>
  );
}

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
      {guest ? (
        <>
          <LivingTorah />
          <Title>Des enseignants vérifiés</Title>
          {data?.teachers.map((t) => <TeacherCard key={t.slug} t={t} />)}
          <Button label="Voir tous les enseignants" onPress={() => router.push("/decouvrir")} />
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
      {STEPS.map(({ Icon, t, d, c }, i) => (
        <Card key={t} style={{ flexDirection: "row", alignItems: "center", gap: 14, overflow: "hidden" }}>
          <T accessible={false} maxFontSizeMultiplier={1} style={{ position: "absolute", right: 14, top: 6, fontFamily: F.title, fontSize: 34, lineHeight: 42 }} color="#ebe6ff">{i + 1}</T>
          <LinearGradient colors={c} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 54, height: 54, borderRadius: 18, alignItems: "center", justifyContent: "center" }}>
            <Icon color={C.white} size={27} />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <T v="h2">{t}</T>
            <T color={C.muted}>{d}</T>
          </View>
        </Card>
      ))}
      <LinkText label="En savoir plus" onPress={() => openPath("/comment-ca-marche")} />

      <Title>Personne ne reste sans étudier</Title>
      <T color={C.muted}>Chacun choisit : faire étudier quelqu&apos;un d&apos;autre, ou être parrainé. Dans les deux cas, tu continues avec ton enseignant.</T>
      <Choice colors={["#4520c9", "#1c1840", C.ink]} title="Je parraine" text={"Tu étudies, et tu fais étudier un autre élève\u00a0: tu gagnes double. Un seul don par mois, selon tes heures d'étude."} list={["5 niveaux : Argent, Or, Platine, Diamant, Diamant Prestige", "Reçu fiscal (CERFA) pour les dons en euros", "« Grâce à toi, 12 heures d'étude offertes ! »"]} />
      <Choice colors={["#db2777", "#e11d48", "#ea580c"]} title="Je me fais parrainer" text="Les moyens ne doivent jamais empêcher d'étudier. Envoie ta demande : l'équipe te recontacte." list={["Demande confidentielle", "Justificatif ou simple appel si besoin", "Heures d'étude offertes par la cagnotte"]} />
      {home?.user.role === "eleve" ? <Button kind="soft" label="Mon engagement" onPress={() => router.push("/engagement")} /> : null}

      <Title>100 % des dons vont aux élèves</Title>
      {data ? <Figures figures={data.figures} /> : null}
      <Button label="Faire un don" onPress={() => router.push("/don")} />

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

/** Je parraine / Je me fais parrainer, aux couleurs du site. */
function Choice({ colors, title, text, list }: { colors: [string, string, string]; title: string; text: string; list: string[] }) {
  return (
    <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 20, gap: 12 }}>
      <T v="title" color={C.white} style={{ fontSize: 26, lineHeight: 31 }}>{title}</T>
      <T color={C.white}>{text}</T>
      {list.map((x) => (
        <View key={x} style={{ flexDirection: "row", gap: 10 }}>
          <CircleCheck color={C.white} size={20} style={{ marginTop: 2 }} />
          <T color={C.white} style={{ flex: 1 }}>{x}</T>
        </View>
      ))}
    </LinearGradient>
  );
}
