import type { StoreSettings } from "@/shared/api/types";

export const DEFAULT_SNEAKER_IMAGE = "/assets/images/sneaker-af1-bone.jpg";

/**
 * Normalize relative asset paths (e.g. "./assets/images/...") so they load
 * properly regardless of the current nested React Router path.
 */
export function resolveAssetUrl(rawPath?: string | null): string {
  const path = (rawPath || "").trim();
  if (!path) return DEFAULT_SNEAKER_IMAGE;
  if (path.startsWith("http://") || path.startsWith("https://") || path.startsWith("data:")) {
    return path;
  }
  if (path.startsWith("./")) {
    return `/${path.slice(2)}`;
  }
  if (path.startsWith("/")) {
    return path;
  }
  return `/${path}`;
}

/**
 * Format monetary values uniformly across Storefront and Admin views.
 */
export function formatMoney(
  amount: number | undefined | null,
  settings?: Pick<StoreSettings, "currency" | "currency_symbol"> | null
): string {
  const value = Number(amount ?? 0);
  const currency = settings?.currency || "EUR";
  const symbol = settings?.currency_symbol || "€";
  if (currency === "UZS") {
    return `${Math.round(value).toLocaleString("ru-RU")} ${symbol}`;
  }
  return `${symbol}${value.toFixed(2)}`;
}
