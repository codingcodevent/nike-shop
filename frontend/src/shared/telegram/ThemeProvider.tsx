import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { ThemeMode } from "@/shared/api/types";
import {
  applyDomTheme,
  initTelegramSdk,
  setManualThemeOverride,
} from "@/shared/telegram/tgClient";
import { readStorageString, writeStorageString } from "@/shared/utils/storage";

const THEME_STORAGE_KEY = "atlete_theme_v1";

interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (next: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = readStorageString(THEME_STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
    return initTelegramSdk();
  });

  useEffect(() => {
    const saved = readStorageString(THEME_STORAGE_KEY);
    const tgScheme = initTelegramSdk((nextFromTg) => {
      if (!readStorageString(THEME_STORAGE_KEY)) {
        setThemeState(nextFromTg);
      }
    });
    if (saved === "dark" || saved === "light") {
      setManualThemeOverride(saved);
      applyDomTheme(saved);
    } else {
      applyDomTheme(tgScheme);
    }
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    writeStorageString(THEME_STORAGE_KEY, next);
    setManualThemeOverride(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
