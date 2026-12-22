import { useEffect } from "react";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";

/** Garde l'écran allumé. Si le téléphone refuse, tant pis : cela ne doit jamais gêner un cours. */
export function useAwake(tag: string) {
  useEffect(() => {
    activateKeepAwakeAsync(tag).catch(() => {});
    return () => void deactivateKeepAwake(tag).catch(() => {});
  }, [tag]);
}
