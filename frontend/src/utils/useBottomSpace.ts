import { BOTTOM_ACTION_SPACE, spacing } from "@/theme/tokens";
import { useBottomInset } from "./useBottomInset";
import { useWide } from "./useWide";

// Padding under scrolling content so the pinned bottom button (or the round "+") never covers the last field
// (spec 2.7). The button sits above the system navigation bar, so that height is added too.
// On a computer those buttons are in the header.
export const useBottomSpace = () => {
  const inset = useBottomInset();
  return (useWide() ? spacing.lg : BOTTOM_ACTION_SPACE) + inset;
};
