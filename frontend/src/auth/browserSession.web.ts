const idIn = (json: string | null): string | undefined => {
  try {
    return json ? JSON.parse(json).id : undefined;
  } catch {
    return undefined;
  }
};

// `key`: where the signed-in user is stored. This tab still shows the previous one, so it starts over.
export const onAccountChangedElsewhere = (key: string, userId: string | undefined) => {
  const check = (event: StorageEvent) => {
    // key null: the whole storage was cleared.
    if (event.key !== null && event.key !== key) return;
    if (idIn(localStorage.getItem(key)) !== userId) window.location.reload();
  };
  window.addEventListener("storage", check);
  return () => window.removeEventListener("storage", check);
};

// Browsers may clear what a site stores when the disk is nearly full, unsent changes included. Chrome and Safari decide by
// themselves; Firefox would ask the user, which is a question out of nowhere.
export const askToKeepStorage = () => {
  if (/Firefox/.test(navigator.userAgent)) return;
  navigator.storage?.persist?.().catch(() => {});
};
