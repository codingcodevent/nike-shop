import {
  BarChart3,
  Crown,
  Footprints,
  LogOut,
  Moon,
  Package,
  Settings,
  Shield,
  ShoppingBag,
  Sun,
  TicketPercent,
  Users,
} from "lucide-react";
import { useState, type ComponentType } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/shared/i18n/useI18n";
import { useTheme } from "@/shared/telegram/ThemeProvider";
import { isTelegramEnv } from "@/shared/telegram/tgClient";
import { BrandLockup } from "@/shared/ui/BrandLockup";
import { useAdmin } from "@/features/admin/AdminContext";
import {
  getAllowedAdminTabs,
  getDefaultAdminTab,
  type AdminTabId,
} from "@/features/admin/adminRbac";
import { DashboardTab } from "@/features/admin/DashboardTab";
import { OrdersTab } from "@/features/admin/OrdersTab";
import { ProductsTab } from "@/features/admin/ProductsTab";
import { PromosTab } from "@/features/admin/PromosTab";
import { SettingsTab } from "@/features/admin/SettingsTab";
import { UsersAuditTab } from "@/features/admin/UsersAuditTab";

export function AdminLayout() {
  const { user, logout } = useAdmin();
  const { lang, setLang, t } = useI18n();
  const { theme, toggleTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<AdminTabId>(() =>
    getDefaultAdminTab(user?.role)
  );

  const allowedIds = getAllowedAdminTabs(user?.role);

  const tabMeta: Record<AdminTabId, { label: string; icon: ComponentType<{ className?: string }> }> = {
    dashboard: { label: t("adminDashboard"), icon: BarChart3 },
    products: { label: t("adminProducts"), icon: Footprints },
    promos: { label: t("adminPromos"), icon: TicketPercent },
    orders: { label: t("adminOrders"), icon: Package },
    users: { label: t("adminUsers"), icon: Users },
    settings: { label: t("adminSettings"), icon: Settings },
  };

  const tabs = allowedIds.map((id) => ({ id, ...tabMeta[id] }));
  const currentTab = tabs.find((item) => item.id === activeTab) ?? tabs[0];
  const isAdmin = user?.role === "admin";

  return (
    <div className="flex min-h-dvh bg-[var(--outer-backdrop)] text-[var(--text-color)]">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-5 md:flex">
        <div className="mb-4 border-b border-[var(--border-subtle)] px-2 pb-4">
          <BrandLockup
            variant="badge"
            subtitle={isAdmin ? t("adminControlCenter") : t("adminModeratorWorkspace")}
          />
        </div>

        <nav className="flex flex-1 flex-col gap-1" aria-label="Admin navigation">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = currentTab?.id === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-11 w-full items-center gap-2.5 rounded-[12px] px-3 text-left text-[13.5px] font-semibold transition-colors ${
                  active
                    ? "bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                    : "text-[var(--hint-color)] hover:bg-[var(--secondary-bg)] hover:text-[var(--text-color)]"
                }`}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] pt-3">
          <Link
            to="/"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-3 text-[13px] font-bold text-[var(--text-color)] hover:bg-[var(--border-subtle)]"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span>{t("adminBackToStore")}</span>
          </Link>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)]/90 px-4 backdrop-blur-lg md:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="md:hidden">
              <BrandLockup variant="compact" />
            </Link>
            <h1 className="m-0 truncate text-[17px] font-extrabold md:text-[19px]">
              {currentTab?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-bold sm:inline-flex ${
                isAdmin
                  ? "bg-blue-500/12 text-[var(--primary-blue)]"
                  : "bg-amber-500/14 text-[var(--warning-color)]"
              }`}
            >
              {isAdmin ? (
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isAdmin ? t("adminRoleAdmin") : t("adminRoleMod")}</span>
            </span>

            <button
              type="button"
              onClick={() => setLang(lang === "uz" ? "en" : "uz")}
              className="min-h-10 min-w-11 rounded-full border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-2.5 text-[12px] font-bold uppercase"
              aria-label={t("language")}
            >
              {lang.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t("themeMode")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--secondary-bg)]"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to="/"
              aria-label={t("adminBackToStore")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--secondary-bg)] md:hidden"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            </Link>

            {!isTelegramEnv() ? (
              <button
                type="button"
                onClick={logout}
                aria-label="Logout"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--danger-color)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 p-3.5 pb-[calc(92px+var(--safe-bottom))] md:p-6 md:pb-8">
          {currentTab?.id === "dashboard" ? <DashboardTab /> : null}
          {currentTab?.id === "products" ? <ProductsTab /> : null}
          {currentTab?.id === "promos" ? <PromosTab /> : null}
          {currentTab?.id === "orders" ? <OrdersTab /> : null}
          {currentTab?.id === "users" ? <UsersAuditTab /> : null}
          {currentTab?.id === "settings" ? <SettingsTab /> : null}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Admin mobile navigation"
          className="glass-nav no-scrollbar fixed inset-x-2.5 bottom-[calc(10px+var(--safe-bottom))] z-30 flex gap-1 overflow-x-auto rounded-[22px] p-1.5 md:hidden"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = currentTab?.id === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex min-h-11 min-w-[70px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[16px] px-2 py-1 text-[10.5px] font-bold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                    : "text-[var(--hint-color)]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
