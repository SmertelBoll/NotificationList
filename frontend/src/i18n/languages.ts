import { getLocales } from "expo-localization";
import type { SelectOption } from "@/components/SelectField";

// The dictionaries are part of the app (i18n/<code>.json), so every language works offline. To add one: a file with
// the same keys as en.json, a line here and in I18nProvider.tsx, and the code in backend/utils/languages.js.
export const LANGUAGES = [
  { code: "en", nativeName: "English", name: "English" },
  { code: "uk", nativeName: "Українська", name: "Ukrainian" },
  { code: "de", nativeName: "Deutsch", name: "German" },
  { code: "fr", nativeName: "Français", name: "French" },
  { code: "es", nativeName: "Español", name: "Spanish" },
  { code: "it", nativeName: "Italiano", name: "Italian" },
  { code: "pl", nativeName: "Polski", name: "Polish" },
  { code: "pt", nativeName: "Português", name: "Portuguese" },
] as const;

export const DEFAULT_LANGUAGE = "en";

const LANGUAGE_CODES: string[] = LANGUAGES.map((lang) => lang.code);

export const deviceLanguage = () => {
  const code = getLocales()[0]?.languageCode;
  return code && LANGUAGE_CODES.includes(code) ? code : DEFAULT_LANGUAGE;
};

// Native names are never translated; the English name is shown under it and is searchable too.
export const LANGUAGE_OPTIONS: SelectOption[] = LANGUAGES.map((lang) => ({
  value: lang.code,
  label: lang.nativeName,
  subtitle: lang.name === lang.nativeName ? undefined : lang.name,
}));
