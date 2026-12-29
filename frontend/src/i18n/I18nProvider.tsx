import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { pluralRules } from "@/utils/intl";
import de from "./de.json";
import en from "./en.json";
import es from "./es.json";
import fr from "./fr.json";
import it from "./it.json";
import pl from "./pl.json";
import pt from "./pt.json";
import uk from "./uk.json";

// Every user-facing string goes through t(key).

type Strings = Record<string, string>;
type Params = Record<string, string | number>;

const DICTIONARIES: Record<string, Strings> = { en, uk, pl, de, es, fr, it, pt };

type I18nContextValue = {
  lang: string;
  t: (key: string, params?: Params) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

const pluralRule = (lang: string, count: number) => {
  try {
    return pluralRules(lang).select(count);
  } catch {
    return count === 1 ? "one" : "other";
  }
};

export function I18nProvider({ lang, children }: { lang: string; children: ReactNode }) {
  const strings = DICTIONARIES[lang] ?? DICTIONARIES.en;

  // Lookup order: chosen language, then English, then the key itself (so a missing key is visible, not blank).
  // Plurals: "key_one" / "key_few" / "key_other" by the language's rules, when params.count is given.
  const t = useCallback(
    (key: string, params?: Params) => {
      const lookup = (k: string) => strings[k] ?? DICTIONARIES.en[k];
      let text: string | undefined;
      if (typeof params?.count === "number") {
        text = lookup(`${key}_${pluralRule(lang, params.count)}`) ?? lookup(`${key}_other`);
      }
      text ??= lookup(key) ?? key;
      if (!params) return text;
      return text.replace(/\{\{(\w+)\}\}/g, (match, name: string) =>
        params[name] === undefined ? match : String(params[name])
      );
    },
    [strings, lang]
  );

  const value = useMemo(() => ({ lang, t }), [lang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n outside I18nProvider");
  return value;
};
