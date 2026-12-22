import { useCallback } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

/** Recharge au retour sur l'écran, puis régulièrement tant qu'il est affiché et que l'application est ouverte. */
export function usePoll(reload: () => unknown, seconds: number) {
  useFocusEffect(
    useCallback(() => {
      reload();
      const timer = setInterval(() => {
        if (AppState.currentState !== "background") reload();
      }, seconds * 1000);
      const sub = AppState.addEventListener("change", (s) => {
        if (s === "active") reload();
      });
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, [reload, seconds]),
  );
}
