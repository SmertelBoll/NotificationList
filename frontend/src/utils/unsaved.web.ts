import { useEffect } from "react";

let forms = 0;
export const hasUnsaved = () => forms > 0;

const ask = (event: BeforeUnloadEvent) => event.preventDefault();

// While a form has unsaved changes, closing or reloading the page asks first (the browser's own question), and the site
// doesn't restart itself for an update.
export const useHoldPage = (dirty: boolean) => {
  useEffect(() => {
    if (!dirty) return;
    forms += 1;
    window.addEventListener("beforeunload", ask);
    return () => {
      forms -= 1;
      window.removeEventListener("beforeunload", ask);
    };
  }, [dirty]);
};
