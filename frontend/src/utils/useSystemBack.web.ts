import { useEffect, useRef } from "react";

type Watcher = { onclose: (() => void) | null; destroy: () => void };
declare const CloseWatcher: { new (): Watcher } | undefined;

// Android's Back in the browser closes an open window or the side menu instead of leaving the screen under it. Only
// there: on a computer the browser would take Escape for the same thing, and Modal already does that.
const supported = typeof CloseWatcher !== "undefined" && /Android/.test(navigator.userAgent);

export const useSystemBack = (open: boolean, close: () => void) => {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!open || !supported) return;
    let watcher: Watcher;
    const watch = () => {
      watcher = new CloseWatcher!();
      watcher.onclose = () => {
        // The window may stay (a question it asks, work it must finish): the next Back is for it too.
        watch();
        latest.current();
      };
    };
    watch();
    return () => watcher.destroy();
  }, [open]);
};
