import type { Metadata } from "next";
import { Radio } from "lucide-react";
import PageHero from "@/components/PageHero";
import LiveSchedule from "./LiveSchedule";
import { toLiveItem } from "@/lib/live-item";
import { getCurrentUser } from "@/lib/server/auth";
import { upcomingLives } from "@/lib/server/live";

export const metadata: Metadata = { title: "Cours de Torah en live, gratuits", description: "Matin, après-midi et soir, des enseignants e-team donnent des cours ouverts à tous. Inscrivez-vous gratuitement : le lien vous est envoyé par e-mail, et le jour J vous rejoignez le cours en vidéo sur e-team." };

export default async function LivePage() {
  const user = await getCurrentUser();
  const lives = await upcomingLives(user ? { id: user.id, gender: user.gender } : null);
  return (
    <>
      <PageHero
        eyebrow="Cours en live · 100 % gratuit"
        title="Des cours de groupe, chaque jour"
        text="Matin, après-midi et soir, des enseignants e-team donnent des cours ouverts à tous. Inscrivez-vous gratuitement : le lien vous est envoyé par e-mail, et le jour J vous rejoignez le cours en vidéo sur e-team."
        gradient="from-teal-400 via-cyan-500 to-sky-600"
        icon={<Radio className="h-7 w-7" />}
      />
      <div className="container-page py-10">
        <LiveSchedule lives={lives.map(toLiveItem)} />
      </div>
    </>
  );
}
