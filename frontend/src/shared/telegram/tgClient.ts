import type { ThemeMode } from "@/shared/api/types";

export interface TelegramWebAppUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  language_code?: string;
}

interface TelegramWebAppInstance {
  platform?: string;
  colorScheme?: "light" | "dark";
  initData?: string;
  initDataUnsafe?: { user?: TelegramWebAppUser };
  themeParams?: { bg_color?: string };
  isVersionAtLeast?: (version: string) => boolean;
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  onEvent?: (eventType: string, cb: () => void) => void;
  offEvent?: (eventType: string, cb: () => void) => void;
  openLink?: (url: string) => void;
  showAlert?: (message: string) => void;
  sendData?: (data: string) => void;
  close?: () => void;
  HapticFeedback?: {
    impactOccurred?: (style: "light" | "medium" | "heavy" | "rigid" | "soft") => void;
    notificationOccurred?: (type: "error" | "success" | "warning") => void;
  };
  MainButton?: {
    setText: (text: string) => void;
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick?: (cb: () => void) => void;
  };
  BackButton?: {
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick?: (cb: () => void) => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebAppInstance;
    };
  }
}

export interface ResolvedTelegramUser {
  isReal: boolean;
  id: number;
  first_name: string;
  last_name: string;
  username: string;
  photo_url: string;
  language_code: string;
}

let initialized = false;
let manualThemeOverride: ThemeMode | null = null;
let activeMainHandler: (() => void) | null = null;
let activeBackHandler: (() => void) | null = null;
let listenersBound = false;

function getRawTg(): TelegramWebAppInstance | null {
  return window.Telegram?.WebApp ?? null;
}

export function isTelegramEnv(): boolean {
  const tg = getRawTg();
  return Boolean(tg && tg.platform && tg.platform !== "unknown");
}

function supports(minVersion: string): boolean {
  const tg = getRawTg();
  return Boolean(
    isTelegramEnv() && tg && typeof tg.isVersionAtLeast === "function" && tg.isVersionAtLeast(minVersion)
  );
}

export function applyDomTheme(scheme: ThemeMode): void {
  const resolved: ThemeMode = scheme === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", resolved);

  const tg = getRawTg();
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    const bg = tg?.themeParams?.bg_color || (resolved === "dark" ? "#111215" : "#ffffff");
    metaTheme.setAttribute("content", bg);
  }

  if (isTelegramEnv() && tg) {
    try {
      tg.setHeaderColor?.("bg_color");
      tg.setBackgroundColor?.("bg_color");
    } catch {
      // Ignore on unsupported Telegram versions
    }
  }
}

export function initTelegramSdk(onThemeChanged?: (theme: ThemeMode) => void): ThemeMode {
  const tg = getRawTg();
  if (tg && !initialized) {
    initialized = true;
    try {
      tg.ready?.();
      tg.expand?.();
    } catch {
      // Safe outside Telegram
    }
  }

  const initialScheme: ThemeMode = tg?.colorScheme === "dark" ? "dark" : "light";
  if (!manualThemeOverride) {
    applyDomTheme(initialScheme);
  }

  if (tg && !listenersBound) {
    listenersBound = true;
    tg.onEvent?.("themeChanged", () => {
      if (!manualThemeOverride) {
        const next: ThemeMode = tg.colorScheme === "dark" ? "dark" : "light";
        applyDomTheme(next);
        onThemeChanged?.(next);
      }
    });

    if (isTelegramEnv() && tg.MainButton) {
      tg.MainButton.onClick(() => activeMainHandler?.());
    }
    if (supports("6.1") && tg.BackButton) {
      tg.BackButton.onClick(() => activeBackHandler?.());
    }
  }

  return manualThemeOverride || initialScheme;
}

export function setManualThemeOverride(scheme: ThemeMode): void {
  manualThemeOverride = scheme;
  applyDomTheme(scheme);
}

export function getTelegramInitData(): string {
  const tg = getRawTg();
  return tg && typeof tg.initData === "string" ? tg.initData : "";
}

export function getTelegramUser(): ResolvedTelegramUser {
  const user = getRawTg()?.initDataUnsafe?.user;
  if (user && user.id) {
    return {
      isReal: true,
      id: user.id,
      first_name: user.first_name || "Sneaker",
      last_name: user.last_name || "",
      username: user.username || "",
      photo_url: user.photo_url || "",
      language_code: user.language_code || "en",
    };
  }

  return {
    isReal: false,
    id: 0,
    first_name: "Guest",
    last_name: "Shopper",
    username: "atlete_guest",
    photo_url: "",
    language_code: "en",
  };
}

export function haptic(style: "light" | "medium" | "heavy" = "light"): void {
  if (!supports("6.1")) return;
  try {
    getRawTg()?.HapticFeedback?.impactOccurred?.(style);
  } catch {
    // Ignore
  }
}

export function hapticSuccess(): void {
  if (!supports("6.1")) return;
  try {
    getRawTg()?.HapticFeedback?.notificationOccurred?.("success");
  } catch {
    // Ignore
  }
}

export function setTelegramMainButton(opts: {
  visible: boolean;
  text?: string;
  onClick?: () => void;
}): void {
  activeMainHandler = opts.onClick ?? null;
  const tg = getRawTg();
  if (!tg?.MainButton || !isTelegramEnv()) return;
  try {
    if (opts.visible) {
      if (opts.text) tg.MainButton.setText(opts.text);
      tg.MainButton.show();
    } else {
      tg.MainButton.hide();
    }
  } catch {
    // Ignore
  }
}

export function setTelegramBackButton(opts: { visible: boolean; onClick?: () => void }): void {
  activeBackHandler = opts.onClick ?? null;
  const tg = getRawTg();
  if (!supports("6.1") || !tg?.BackButton) return;
  try {
    if (opts.visible) {
      tg.BackButton.show();
    } else {
      tg.BackButton.hide();
    }
  } catch {
    // Ignore
  }
}

export function openExternalUrl(url: string): void {
  const tg = getRawTg();
  if (isTelegramEnv() && tg?.openLink) {
    tg.openLink(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function showTelegramAlert(message: string): boolean {
  const tg = getRawTg();
  if (isTelegramEnv() && tg?.showAlert) {
    try {
      tg.showAlert(message);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function sendTelegramOrderData(payload: unknown): {
  sentViaTelegram: boolean;
  payload: string;
} {
  const jsonString = JSON.stringify(payload);
  const tg = getRawTg();
  if (isTelegramEnv() && tg?.sendData) {
    try {
      tg.sendData(jsonString);
      return { sentViaTelegram: true, payload: jsonString };
    } catch {
      return { sentViaTelegram: false, payload: jsonString };
    }
  }
  return { sentViaTelegram: false, payload: jsonString };
}
