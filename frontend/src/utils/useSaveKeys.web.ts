import { useEffect, useRef } from "react";
import { useNavigation } from "expo-router";
import { useWide } from "./useWide";

// Enter in a one-line field saves the form, Ctrl+Enter and Ctrl+S save from anywhere in it. Only on a computer: on a
// phone's keyboard Enter means "done typing".
export const useSaveKeys = (save: () => void) => {
  const wide = useWide();
  const navigation = useNavigation();
  const latest = useRef(save);
  useEffect(() => {
    latest.current = save;
  });
  useEffect(() => {
    if (!wide) return;
    const onKey = (event: KeyboardEvent) => {
      const command = event.ctrlKey || event.metaKey;
      const enter = event.key === "Enter" && (command || event.target instanceof HTMLInputElement);
      if (!enter && !(command && event.code === "KeyS")) return;
      // Not for a form under another one, or under a window.
      if (event.isComposing || event.repeat || !navigation.isFocused() || document.querySelector('[aria-modal="true"]')) return;
      event.preventDefault();
      latest.current();
    };
    // On the way down: the fields keep their keys to themselves.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [wide, navigation]);
};
