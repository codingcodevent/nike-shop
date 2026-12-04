import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { Lang, LocalizedText } from "@/shared/api/types";
import { DICTIONARIES, type TranslationKey } from "@/shared/i18n/dictionaries";
import { readStorageString, writeStorageString } from "@/shared/utils/storage";

const LANG_STORAGE_KEY = "atlete_lang_v1";

function resolveInitialLang(): Lang {
  const params = new URLSearchParams(window.location.search);
  const urlLang = params.get("lang");
  if (urlLang === "uz" || urlLang === "en") return urlLang;

  const stored = readStorageString(LANG_STORAGE_KEY).replace(/^"|"$/g, "");
  if (stored === "uz" || stored === "en") return stored;
  return "uz";
}

interface I18nContextValue {
  lang: Lang;
  setLang: (next: Lang) => void;
  t: (key: TranslationKey) => string;
  loc: (text: LocalizedText | string | undefined | null) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(resolveInitialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeStorageString(LANG_STORAGE_KEY, next);
    document.documentElement.lang = next;
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return DICTIONARIES[lang][key] ?? DICTIONARIES.en[key] ?? key;
    },
    [lang]
  );

  const loc = useCallback(
    (text: LocalizedText | string | undefined | null): string => {
      if (!text) return "";
      if (typeof text === "string") return text;
      return text[lang] || text.en || text.uz || "";
    },
    [lang]
  );

  return (
    <I18nContext.Provider value={{ lang, setLang, t, loc }}>{children}</I18nContext.Provider>
  );
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}
