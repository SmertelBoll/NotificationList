import type { ThemeMode } from "@/theme/ThemeProvider";
import type { LeapDay } from "@/data/birthdays";
import type { ReminderDefaults } from "@/data/reminders";
import type { DateFormat } from "@/utils/dates";

// Profile screen; mirrors backend/models/user.js.
export type UserSettings = ReminderDefaults & {
  notifications: boolean;
  showAge: boolean;
  // What the calendar shows: birthdays, one-time events, regular ones.
  showBirthdays: boolean;
  showEvents: boolean;
  showRegular: boolean;
  leapDay: LeapDay;
  firstDayOfWeek: number;
  dateFormat: DateFormat;
};

export type User = {
  id: string;
  email: string;
  name: string;
  avatar: { icon: string; color: string };
  language: string;
  theme: ThemeMode;
  settings: UserSettings;
  dataEpoch: number;
  createdAt: string;
};

export type UserPatch = Partial<Pick<User, "name" | "avatar" | "language" | "theme">> & {
  settings?: Partial<UserSettings>;
};

export type AuthPayload = {
  user: User;
  sessionId: string;
  accessToken: string;
  refreshToken: string;
};

export type DeviceInfo = {
  deviceId: string;
  deviceName: string;
  platform: "ios" | "android" | "web" | "other";
  appVersion: string;
};

export type Language = { code: string; name: string; nativeName: string };
