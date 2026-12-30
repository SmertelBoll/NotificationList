export const onOnline = (listener: () => void) => {
  const call = () => listener();
  window.addEventListener("online", call);
  return () => window.removeEventListener("online", call);
};
