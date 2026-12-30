import { Platform, useWindowDimensions } from "react-native";

// A computer's window: the menu stays open at the side, the content keeps a comfortable width.
const WIDE = 900;
export const useWide = () => useWindowDimensions().width >= WIDE && Platform.OS === "web";

export const COLUMN_WIDTH = 760;
export const WINDOW_WIDTH = 520;
export const DIALOG_WIDTH = 440;
