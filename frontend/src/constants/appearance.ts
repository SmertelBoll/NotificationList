import type MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import type { CustomIconName } from "@/components/AppIcon";

// The allowed icons and colors live in one place.

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
// What groups and avatars can pick: a Material icon or one of ours (components/AppIcon.tsx).
export type IconChoice = IconName | CustomIconName;
export type IconSection = { title: string; icons: IconChoice[] };

// What a group can pick; the first 7 are shown inline.
export const GROUP_ICON_SECTIONS: IconSection[] = [
  {
    title: "icons.people",
    icons: ["home-heart", "account-group", "heart", "briefcase", "school", "star", "baby-face-outline", "human-male-female-child", "account-tie", "handshake", "account-heart", "face-woman", "face-man", "hand-wave"],
  },
  {
    title: "icons.symbols",
    icons: ["gift", "cake-variant", "party-popper", "balloon", "crown", "soccer", "dumbbell", "music", "gamepad-variant", "palette", "book-open-variant", "coffee", "glass-cocktail", "airplane", "car", "church", "laptop", "city", "pine-tree", "flower"],
  },
  { title: "icons.animals", icons: ["paw", "cat", "dog", "rabbit", "penguin", "owl", "giraffe", "unicorn"] },
];

// The profile icon.
export const AVATAR_ICON_SECTIONS: IconSection[] = [
  {
    title: "icons.people",
    icons: ["account", "face-man", "face-woman", "emoticon-happy-outline", "emoticon-cool-outline", "robot-happy-outline", "alien-outline", "account-tie", "account-cowboy-hat", "face-man-profile", "face-woman-profile", "emoticon-excited-outline", "baby-face-outline", "ghost-outline"],
  },
  {
    title: "icons.animals",
    icons: ["cat", "dog", "panda", "owl", "rabbit", "penguin", "fish", "koala", "giraffe", "duck", "bee", "butterfly", "turtle", "unicorn"],
  },
  {
    title: "icons.symbols",
    icons: ["star", "heart", "crown", "rocket-launch", "flower", "pine-tree", "coffee", "music", "gamepad-variant", "bike", "airplane", "palette", "book-open-variant", "briefcase", "school", "weather-sunny", "moon-waning-crescent", "lightning-bolt", "fire", "snowflake", "leaf"],
  },
];

// Fill the quick rows under the form until the user has used enough colors of their own (spec 5.2).
export const QUICK_COLORS = [
  "#42a5f5", "#66bb6a", "#ffa726", "#ef5350", "#ab47bc", "#26a69a", "#8d6e63",
  "#ffca28", "#ec407a", "#5c6bc0", "#26c6da", "#9ccc65", "#78909c", "#ff7043",
];

// Two rows of seven.
export const QUICK_COLOR_COUNT = 14;

export const DEFAULT_COLOR = QUICK_COLORS[0];

const hslToHex = (h: number, s: number, l: number) => {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const value = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
};

const LIGHTNESS = [30, 40, 50, 60, 70, 80];

// Pages of shades, swiped sideways (spec 5.2): each page is a hue range, each row one hue from dark to light.
export const COLOR_PAGES: string[][][] = [
  [0, 12, 24, 36, 48],
  [60, 75, 90, 110, 130],
  [150, 165, 180, 195, 210],
  [220, 235, 250, 265, 280],
  [290, 305, 320, 335, 350],
].map((hues) => hues.map((hue) => LIGHTNESS.map((lightness) => hslToHex(hue, 70, lightness))));

// Greys and browns: low saturation, the same lightness steps.
COLOR_PAGES.push(
  [0, 20, 30, 200, 220].map((hue, index) =>
    LIGHTNESS.map((lightness) => hslToHex(hue, index === 0 ? 0 : 25, lightness))
  )
);

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
