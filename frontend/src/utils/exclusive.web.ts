// Runs `work` while no other tab of the site runs anything under the same name. After waitMs it goes ahead anyway:
// a tab the system has put to sleep must not hold up the others, and everything run this way can stand an overlap.
export const exclusive = async <T,>(name: string, waitMs: number, work: () => Promise<T>): Promise<T> => {
  if (!navigator.locks) return work();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), waitMs);
  let started = false;
  try {
    return (await navigator.locks.request(`notificationlist.${name}`, { signal: controller.signal }, () => {
      clearTimeout(timer);
      started = true;
      return work();
    })) as T;
  } catch (error) {
    if (started) throw error;
    return work();
  } finally {
    clearTimeout(timer);
  }
};
