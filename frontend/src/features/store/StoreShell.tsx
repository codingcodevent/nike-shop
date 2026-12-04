import {
  Bell,
  ChevronLeft,
  Heart,
  Home,
  Moon,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sun,
  User,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useI18n } from "@/shared/i18n/useI18n";
import { useTheme } from "@/shared/telegram/ThemeProvider";
import {
  getTelegramUser,
  haptic,
  setTelegramBackButton,
} from "@/shared/telegram/tgClient";
import { BrandLockup } from "@/shared/ui/BrandLockup";
import { useCart } from "@/features/cart/CartContext";
import { useStore } from "@/features/store/StoreContext";
import { NotificationsModal } from "@/features/store/NotificationsModal";
import { OnboardingView } from "@/features/store/OnboardingView";

interface StoreShellProps {
  children: ReactNode;
}

export function StoreShell({ children }: StoreShellProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { lang, setLang, t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { categories, viewerRole, showOnboarding, completeOnboarding } = useStore();
  const { favorites, totals, clearCart } = useCart();

  const [notifOpen, setNotifOpen] = useState(false);
  const [compactForPath, setCompactForPath] = useState<string | null>(null);

  const navRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number }>({
    left: 6,
    width: 72,
  });

  const user = useMemo(() => getTelegramUser(), []);
  const initials = `${user.first_name[0] || "A"}${user.last_name[0] || ""}`.toUpperCase();

  const isHome = pathname === "/";
  const isProduct = pathname.startsWith("/product/");
  const isAbout = pathname === "/about";
  const isContact = pathname === "/contact";
  const hideMobileNav = isProduct || isAbout || isContact;
  const navCompact = !hideMobileNav && compactForPath === pathname;

  const activeTabKey = useMemo(() => {
    if (pathname.startsWith("/shop")) return "shop";
    if (pathname.startsWith("/favorites")) return "favorites";
    if (pathname.startsWith("/cart")) return "cart";
    if (pathname.startsWith("/profile") || isAbout || isContact) return "profile";
    return "home";
  }, [pathname, isAbout, isContact]);

  const headerTitle = useMemo(() => {
    if (pathname === "/shop") return t("categoriesTitle");
    if (pathname.startsWith("/shop/")) {
      const slug = pathname.replace("/shop/", "");
      const cat = categories.find((c) => c.slug === slug);
      return cat ? (lang === "uz" ? cat.title.uz : cat.title.en) : t("categoriesTitle");
    }
    if (pathname === "/favorites") return `${t("favoritesTitle")} (${favorites.length})`;
    if (pathname === "/cart") return `${t("cartTitle")} (${totals.itemCount})`;
    if (pathname === "/profile") return t("profileTitle");
    if (isAbout) return t("aboutTitle");
    if (isContact) return t("contactTitle");
    return "";
  }, [pathname, categories, lang, favorites.length, totals.itemCount, isAbout, isContact, t]);

  const handleGoBack = useCallback(() => {
    haptic("light");
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  }, [navigate]);

  // Sync native Telegram BackButton
  useEffect(() => {
    if (showOnboarding) {
      setTelegramBackButton({ visible: false });
      return;
    }
    setTelegramBackButton({
      visible: !isHome,
      onClick: handleGoBack,
    });
  }, [showOnboarding, isHome, handleGoBack]);

  // Reset scroll position on route transitions
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);

  // Apple Liquid Glass scroll-down compacting behavior on mobile bottom nav
  useEffect(() => {
    if (hideMobileNav) return;
    let lastY = window.scrollY || 0;
    const onScroll = () => {
      const y = Math.max(0, window.scrollY || 0);
      const delta = y - lastY;
      if (y < 48 || delta < -8) {
        setCompactForPath(null);
      } else if (y > 110 && delta > 10) {
        setCompactForPath(pathname);
      }
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [hideMobileNav, pathname]);

  const syncPill = useCallback(() => {
    const activeEl = tabRefs.current[activeTabKey];
    if (!activeEl) return;
    setPillStyle({ left: activeEl.offsetLeft, width: activeEl.offsetWidth });
  }, [activeTabKey]);

  useLayoutEffect(() => {
    syncPill();
  }, [syncPill, navCompact, hideMobileNav]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(() => syncPill());
    observer.observe(navEl);
    return () => observer.disconnect();
  }, [syncPill]);

  if (showOnboarding) {
    return <OnboardingView onFinish={completeOnboarding} />;
  }

  const navItems = [
    { key: "home", to: "/", label: t("navHome"), icon: Home },
    { key: "shop", to: "/shop", label: t("navShop"), icon: ShoppingBag },
    { key: "favorites", to: "/favorites", label: t("navFavorites"), icon: Heart },
    {
      key: "cart",
      to: "/cart",
      label: t("navCart"),
      icon: ShoppingCart,
      badge: totals.itemCount,
    },
    { key: "profile", to: "/profile", label: t("navProfile"), icon: User },
  ];

  const isStaff = viewerRole === "admin" || viewerRole === "moderator";

  return (
    <div className="relative flex min-h-dvh flex-col bg-[var(--bg-color)] text-[var(--text-color)]">
      {/* Desktop Top Navigation Bar */}
      <header className="sticky top-0 z-38 hidden border-b border-[var(--border-subtle)] bg-[var(--bg-color)]/85 backdrop-blur-xl md:block">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-6">
          <Link to="/" className="shrink-0">
            <BrandLockup variant="badge" subtitle="Sneaker Boutique" />
          </Link>

          <nav className="flex items-center gap-1" aria-label="Desktop navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTabKey === item.key;
              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  onClick={() => haptic("light")}
                  className={`relative inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors ${
                    active
                      ? "bg-[var(--btn-color)] text-[var(--btn-text-color)] shadow-sm"
                      : "text-[var(--hint-color)] hover:bg-[var(--secondary-bg)] hover:text-[var(--text-color)]"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                        active
                          ? "bg-[var(--btn-text-color)] text-[var(--btn-color)]"
                          : "bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                      }`}
                    >
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isStaff ? (
              <Link
                to="/admin"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-3.5 text-[12.5px] font-bold text-[var(--text-color)] transition-colors hover:bg-[var(--border-subtle)]"
              >
                <ShieldCheck className="h-4 w-4 text-[var(--primary-blue)]" aria-hidden="true" />
                <span>Admin</span>
              </Link>
            ) : null}

            <button
              type="button"
              onClick={() => setLang(lang === "uz" ? "en" : "uz")}
              className="glass-control min-h-10 min-w-11 rounded-full px-3 text-[12px] font-bold uppercase text-[var(--text-color)]"
              aria-label={t("language")}
            >
              {lang.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="glass-control inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-color)]"
              aria-label={t("themeMode")}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="glass-control relative inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-color)]"
              aria-label={t("notificationsTitle")}
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-[var(--danger-color)]" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Scroll-Edge Top Fade & Floating Header */}
      <div
        className="scroll-edge-top pointer-events-none fixed inset-x-0 top-0 z-25 h-[calc(64px+var(--safe-top))] md:hidden"
        aria-hidden="true"
      />

      <header className="sticky top-0 z-38 flex h-[calc(58px+var(--safe-top))] items-center justify-between px-4 pt-[calc(6px+var(--safe-top))] md:hidden">
        {isHome ? (
          <>
            <div className="flex min-w-16 items-center">
              <BrandLockup variant="compact" />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  haptic("light");
                  setNotifOpen(true);
                }}
                aria-label={t("notificationsTitle")}
                className="glass-control relative inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-color)] transition-transform active:scale-90"
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full border border-[var(--bg-color)] bg-[var(--danger-color)]" />
              </button>
              <Link
                to="/profile"
                onClick={() => haptic("light")}
                aria-label={t("profileTitle")}
                className="glass-control inline-flex h-11 w-11 items-center justify-center overflow-hidden rounded-full text-[12px] font-bold text-[var(--text-color)] transition-transform active:scale-90"
              >
                {user.photo_url ? (
                  <img
                    src={user.photo_url}
                    alt={user.first_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{initials}</span>
                )}
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="flex min-w-16 items-center">
              <button
                type="button"
                onClick={handleGoBack}
                aria-label={t("back")}
                className="glass-control inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--text-color)] transition-transform active:scale-90"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {isAbout ? (
              <BrandLockup variant="compact" />
            ) : (
              <h1 className="m-0 flex-1 truncate text-center text-[16.5px] font-bold tracking-tight text-[var(--text-color)]">
                {headerTitle}
              </h1>
            )}

            <div className="flex min-w-16 items-center justify-end">
              {pathname === "/cart" && totals.itemCount > 0 ? (
                <button
                  type="button"
                  onClick={clearCart}
                  className="glass-control min-h-10 rounded-full px-3 text-[12px] font-bold text-[var(--text-color)] transition-transform active:scale-95"
                >
                  {t("clearAll")}
                </button>
              ) : null}
            </div>
          </>
        )}
      </header>

      {/* Main Content Area */}
      <main
        className={`mx-auto w-full max-w-7xl flex-1 px-4 pt-1.5 md:px-6 md:py-8 ${
          hideMobileNav
            ? "pb-[calc(32px+var(--safe-bottom))] md:pb-12"
            : "pb-[calc(104px+var(--safe-bottom))] md:pb-12"
        }`}
      >
        {children}
      </main>

      {/* Mobile Scroll-Edge Bottom Fade */}
      {!hideMobileNav ? (
        <div
          className="scroll-edge-bottom pointer-events-none fixed inset-x-0 bottom-0 z-35 h-[calc(92px+var(--safe-bottom))] md:hidden"
          aria-hidden="true"
        />
      ) : null}

      {/* Mobile Floating Liquid Glass Capsule Bottom Navigation */}
      {!hideMobileNav ? (
        <nav
          ref={navRef}
          aria-label="Mobile navigation"
          className={`glass-nav fixed bottom-[calc(12px+var(--safe-bottom))] left-1/2 z-40 grid w-[calc(100%-24px)] max-w-[406px] -translate-x-1/2 grid-cols-5 items-stretch overflow-hidden rounded-full p-1.5 transition-all duration-300 md:hidden ${
            navCompact ? "h-[52px]" : "h-[68px]"
          }`}
        >
          {/* Specular Rim Sheen */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-[1px] z-0 rounded-full bg-gradient-to-b from-white/40 via-white/5 to-white/10 dark:from-white/20 dark:via-white/5 dark:to-white/5"
          />

          {/* Sliding Liquid Glass Active Pill */}
          <span
            aria-hidden="true"
            className="glass-active-pill pointer-events-none absolute top-1.5 bottom-1.5 left-0 z-1 rounded-full transition-all duration-300 ease-out"
            style={{
              width: `${pillStyle.width}px`,
              transform: `translate3d(${pillStyle.left}px, 0, 0)`,
            }}
          />

          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTabKey === item.key;
            return (
              <NavLink
                key={item.key}
                ref={(el) => {
                  tabRefs.current[item.key] = el;
                }}
                to={item.to}
                onClick={() => haptic("light")}
                className={`relative z-2 flex flex-col items-center justify-center rounded-full transition-colors ${
                  navCompact ? "gap-0" : "gap-0.5"
                } ${
                  active
                    ? "font-bold text-[var(--glass-active-ink)]"
                    : "font-semibold text-[var(--glass-inactive-ink)]"
                }`}
              >
                <span className="relative inline-flex">
                  <Icon
                    className="h-5 w-5"
                    fill={active && (item.key === "home" || item.key === "favorites") ? "currentColor" : "none"}
                    strokeWidth={active ? 2.2 : 1.9}
                    aria-hidden="true"
                  />
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`absolute -top-1.5 -right-2.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-[1.5px] px-1 text-[10px] font-bold tabular-nums shadow ${
                        active
                          ? "border-[#14161c]/85 bg-white text-[#111111]"
                          : "border-white/90 bg-[#141414] text-white dark:border-[#181a20]/90 dark:bg-white dark:text-[#111111]"
                      }`}
                    >
                      {item.badge > 99 ? "99+" : item.badge}
                    </span>
                  ) : null}
                </span>
                <span
                  className={`text-[10px] leading-tight tracking-tight transition-all duration-200 ${
                    navCompact ? "max-h-0 overflow-hidden opacity-0" : "max-h-4 opacity-100"
                  }`}
                >
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </nav>
      ) : null}

      <NotificationsModal open={notifOpen} onOpenChange={setNotifOpen} />
    </div>
  );
}
