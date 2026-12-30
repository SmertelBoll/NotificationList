import { Platform, useWindowDimensions, type DimensionValue, type PressableStateCallbackType } from "react-native";
import { spacing } from "@/theme/tokens";

// A computer's window: the menu stays open at the side, the screens lay themselves out over the whole width.
const WIDE = 900;
export const useWide = () => useWindowDimensions().width >= WIDE && Platform.OS === "web";

// Room for a month with names in it and a day beside it.
export const useRoomy = () => useWindowDimensions().width >= 1200 && Platform.OS === "web";

export const SIDEBAR_WIDTH = 280;
// On a very large monitor the screens stop growing here.
export const PAGE_WIDTH = 1400;
export const COLUMN_WIDTH = 760;
export const WINDOW_WIDTH = 520;
export const DIALOG_WIDTH = 440;

// From the edge of a screen to what is in it.
export const usePagePadding = () => (useWide() ? spacing.lg : spacing.md);

const CARD_WIDTH = 330;
// How many cards stand side by side, and how wide one is: the last row's keep to their columns.
export const useColumns = (): { columns: number; width: DimensionValue } => {
  const { width } = useWindowDimensions();
  const room = Math.min(width - SIDEBAR_WIDTH, PAGE_WIDTH) - spacing.lg * 2;
  const columns = useWide() ? Math.max(1, Math.floor((room + spacing.md) / (CARD_WIDTH + spacing.md))) : 1;
  return { columns, width: columns > 1 ? (`calc((100% - ${(columns - 1) * spacing.md}px) / ${columns})` as DimensionValue) : "100%" };
};

// Pressed, or under the mouse.
export const isHot = (state: PressableStateCallbackType) => state.pressed || Boolean((state as { hovered?: boolean }).hovered);
