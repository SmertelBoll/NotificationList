import type { ReactNode } from "react";
import { View } from "react-native";

// Fields of a login or a new password. In the browser it is a real form (Form.web.tsx).
export function Form({ children, gap }: { children: ReactNode; gap: number; username?: string }) {
  return <View style={{ gap }}>{children}</View>;
}
