import {
  ChevronRight,
  Globe,
  Info,
  MapPin,
  Moon,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useI18n } from "@/shared/i18n/useI18n";
import { useTheme } from "@/shared/telegram/ThemeProvider";
import { getTelegramUser, haptic, isTelegramEnv } from "@/shared/telegram/tgClient";
import { formatMoney } from "@/shared/utils/format";
import { useCart } from "@/features/cart/CartContext";
import { useStore } from "@/features/store/StoreContext";

export function ProfileView() {
  const navigate = useNavigate();
  const { settings, viewerRole, replayOnboarding } = useStore();
  const { orders, refreshMyOrders } = useCart();
  const { lang, setLang, t } = useI18n();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    void refreshMyOrders();
  }, [refreshMyOrders]);

  const tgUser = getTelegramUser();
  const fullName = tgUser.isReal
    ? `${tgUser.first_name}${tgUser.last_name ? ` ${tgUser.last_name}` : ""}`
    : t("guestShopper");
  const initials = tgUser.isReal
    ? `${tgUser.first_name[0] || "A"}${tgUser.last_name[0] || ""}`.toUpperCase()
    : "GS";
  const tgModeLabel = isTelegramEnv() ? `Telegram ID: ${tgUser.id}` : t("browserPreviewMode");
  const isStaff = viewerRole === "admin" || viewerRole === "moderator";

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {isStaff ? (
        <Link
          to="/admin"
          className="flex items-center justify-between gap-3 rounded-[20px] bg-gradient-to-br from-[#141414] to-[#2a2d37] p-4 text-white shadow-lg transition-transform active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="m-0 text-[14px] font-bold">{t("openAdminPanel")}</p>
              <p className="m-0 text-[12px] text-white/75">{t("openAdminPanelSub")}</p>
            </div>
          </div>
          <span className="rounded-full bg-white/16 px-3 py-1 text-[11px] font-bold uppercase">
            {viewerRole}
          </span>
        </Link>
      ) : null}

      {/* User Card */}
      <div className="flex items-center gap-3.5 rounded-[24px] bg-[var(--secondary-bg)] p-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--btn-color)] text-[20px] font-extrabold text-[var(--btn-text-color)]">
          {tgUser.photo_url ? (
            <img src={tgUser.photo_url} alt={fullName} className="h-full w-full object-cover" />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div className="min-w-0">
          <h3 className="m-0 truncate text-[17px] font-bold text-[var(--text-color)]">
            {fullName}
          </h3>
          <p className="m-0 text-[12.5px] text-[var(--hint-color)]">
            {tgUser.username ? `@${tgUser.username}` : t("telegramShopper")}
          </p>
          <span className="mt-1.5 inline-flex items-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-color)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--hint-color)]">
            {tgModeLabel}
          </span>
        </div>
      </div>

      {/* Preferences: Language & Theme */}
      <div className="overflow-hidden rounded-[24px] bg-[var(--secondary-bg)]">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color)] text-[var(--text-color)]">
              <Globe className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="text-[14px] font-bold">{t("language")}</div>
              <div className="text-[12px] text-[var(--hint-color)]">{t("langDesc")}</div>
            </div>
          </div>
          <div className="inline-flex rounded-full bg-[var(--bg-color)] p-1">
            {(["en", "uz"] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  haptic("light");
                  setLang(code);
                }}
                className={`min-h-9 min-w-11 rounded-full px-3 text-[12px] font-bold uppercase transition-colors ${
                  lang === code
                    ? "bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                    : "text-[var(--hint-color)]"
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color)] text-[var(--text-color)]">
              <Moon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="text-[14px] font-bold">{t("themeMode")}</div>
              <div className="text-[12px] text-[var(--hint-color)]">
                tg.colorScheme: {theme}
              </div>
            </div>
          </div>
          <div className="inline-flex rounded-full bg-[var(--bg-color)] p-1">
            {(["light", "dark"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  haptic("light");
                  setTheme(mode);
                }}
                className={`min-h-9 rounded-full px-3 text-[12px] font-bold transition-colors ${
                  theme === mode
                    ? "bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                    : "text-[var(--hint-color)]"
                }`}
              >
                {t(mode)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Store Info Links */}
      <div className="overflow-hidden rounded-[24px] bg-[var(--secondary-bg)]">
        <button
          type="button"
          onClick={() => {
            haptic("light");
            navigate("/about");
          }}
          className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 text-left transition-colors hover:bg-[var(--border-subtle)]"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color)]">
              <Info className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="text-[14px] font-bold">{t("aboutTitle")}</div>
              <div className="text-[12px] text-[var(--hint-color)]">{t("aboutStorySub")}</div>
            </div>
          </div>
          <ChevronRight className="h-4.5 w-4.5 text-[var(--hint-color)]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => {
            haptic("light");
            navigate("/contact");
          }}
          className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3 text-left transition-colors hover:bg-[var(--border-subtle)]"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color)]">
              <MapPin className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="text-[14px] font-bold">{t("contactTitle")}</div>
              <div className="text-[12px] text-[var(--hint-color)]">{t("contactSub")}</div>
            </div>
          </div>
          <ChevronRight className="h-4.5 w-4.5 text-[var(--hint-color)]" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => {
            haptic("light");
            replayOnboarding();
          }}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--border-subtle)]"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color)]">
              <RotateCcw className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="text-[14px] font-bold">{t("welcomeScreen")}</div>
              <div className="text-[12px] text-[var(--hint-color)]">{t("welcomeScreenSub")}</div>
            </div>
          </div>
          <ChevronRight className="h-4.5 w-4.5 text-[var(--hint-color)]" aria-hidden="true" />
        </button>
      </div>

      {/* Order History */}
      <div className="pt-1">
        <h4 className="mb-2 pl-1 text-[12.5px] font-bold uppercase tracking-wider text-[var(--hint-color)]">
          {t("myOrders")}
        </h4>

        {orders.length === 0 ? (
          <p className="rounded-[18px] bg-[var(--secondary-bg)] px-4 py-3.5 text-[13px] text-[var(--hint-color)]">
            {t("noOrdersYet")}
          </p>
        ) : (
          <div className="space-y-2">
            {orders.slice(0, 5).map((order, idx) => (
              <div
                key={order.order_number || idx}
                className="flex items-center justify-between rounded-[16px] bg-[var(--secondary-bg)] px-4 py-3"
              >
                <div>
                  <div className="text-[13.5px] font-bold">{order.order_number}</div>
                  <div className="mt-0.5 text-[12px] text-[var(--hint-color)]">
                    {(order.items || []).length} {t("itemsLabel")}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-[13.5px] font-extrabold">
                    {formatMoney(order.total_amount, settings)}
                  </div>
                  <span className="mt-0.5 inline-block rounded-full bg-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-bold uppercase">
                    {order.status || "new"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
