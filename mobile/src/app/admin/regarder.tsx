import { useCallback, useMemo } from "react";
import { router, useLocalSearchParams } from "expo-router";
import VideoRoom from "@/components/VideoRoom";

/** Vidéo ouverte depuis l'administration : regarder un cours sans apparaître, ou tester la vidéo. */
export default function WatchScreen() {
  const { video, seul } = useLocalSearchParams<{ video: string; seul?: string }>();
  const room = useMemo(() => {
    const [url, token] = String(video).split("?t=");
    return { url, token };
  }, [video]);
  const leave = useCallback(() => (router.canGoBack() ? router.back() : router.replace("/admin")), []);
  return <VideoRoom room={room} title="l'autre personne" watch={!!seul} onLeave={leave} />;
}
