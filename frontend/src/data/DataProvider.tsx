import { startTransition, useEffect, useState, type ReactNode } from "react";
import { AppState, View } from "react-native";
import type { User } from "@/api/types";
import { ScreenHeader } from "@/components/ScreenHeader";
import { Skeleton } from "@/components/Skeleton";
import { useTheme } from "@/theme/ThemeProvider";
import { onOnline } from "@/utils/online";
import { countOutbox, getMeta, loadAll, onOutsideChange, setMeta, wipeLocal } from "./store";
import { recountPending, requestSync, startSync, stopSync } from "./sync";

const SYNC_EVERY_MS = 60 * 1000;

// The device keeps one user's data. Another account signing in starts from an empty database; the same account
// signing in again finds its records (and any unsent changes, spec 3.3) where it left them.
const bindUser = async (user: User) => {
  const owner = await getMeta("userId");
  if (owner !== user.id) {
    await wipeLocal();
    await setMeta({ userId: user.id, email: user.email, epoch: String(user.dataEpoch), cursor: "0" });
  }
};

// For the sign-in screen (spec 3.3): unsent changes of a different account that signing in would erase.
export const pendingChangesOfOtherAccount = async (email: string) => {
  const owner = await getMeta("email");
  if (!owner || owner.toLowerCase() === email.trim().toLowerCase()) return 0;
  return countOutbox();
};

export function DataProvider({ user, children }: { user: User; children: ReactNode }) {
  const [readyFor, setReadyFor] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await bindUser(user);
      await loadAll();
      await startSync();
      if (cancelled) return;
      // The list is drawn in slices behind its outlines, which stay up until it's ready.
      startTransition(() => setReadyFor(user.id));
      requestSync();
    })();

    const foreground = AppState.addEventListener("change", (next) => {
      if (next === "active") requestSync();
    });
    const stopOnline = onOnline(requestSync);
    // A burst of changes in another tab leads to one reading.
    let reading: ReturnType<typeof setTimeout> | null = null;
    const stopListening = onOutsideChange(() => {
      reading ??= setTimeout(() => {
        reading = null;
        Promise.all([loadAll(), recountPending()]).catch((error) => console.warn("reload:", error));
      }, 150);
    });
    const timer = setInterval(() => {
      if (AppState.currentState === "active") requestSync();
    }, SYNC_EVERY_MS);

    return () => {
      cancelled = true;
      foreground.remove();
      stopOnline();
      clearInterval(timer);
      stopListening();
      if (reading) clearTimeout(reading);
      stopSync();
    };
    // Only a different account rebinds; profile edits of the same user don't.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  if (readyFor !== user.id) return <Opening />;
  return children;
}

// The list's outlines while the records are read from the device's database.
function Opening() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader left="none" title=" " />
      <Skeleton shape="list" />
    </View>
  );
}
