import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { I18nProvider } from "@/shared/i18n/useI18n";
import { ThemeProvider } from "@/shared/telegram/ThemeProvider";
import { ErrorBoundary } from "@/shared/ui/ErrorBoundary";
import { AdminSkeleton } from "@/shared/ui/Skeleton";
import { ToastProvider } from "@/shared/ui/Toast";
import { CartProvider } from "@/features/cart/CartContext";
import { CartView } from "@/features/cart/CartView";
import { FavoritesView } from "@/features/favorites/FavoritesView";
import { ProductDetailView } from "@/features/product/ProductDetailView";
import { AboutView } from "@/features/profile/AboutView";
import { ContactView } from "@/features/profile/ContactView";
import { ProfileView } from "@/features/profile/ProfileView";
import { HomeView } from "@/features/store/HomeView";
import { ShopView } from "@/features/store/ShopView";
import { StoreProvider } from "@/features/store/StoreContext";
import { StoreShell } from "@/features/store/StoreShell";

const AdminGuard = lazy(() =>
  import("@/features/admin/AdminGuard").then((mod) => ({ default: mod.AdminGuard }))
);

function StorefrontRoutes() {
  return (
    <StoreProvider>
      <CartProvider>
        <StoreShell>
          <Routes>
            <Route path="/" element={<HomeView />} />
            <Route path="/shop" element={<ShopView />} />
            <Route path="/shop/:category" element={<ShopView />} />
            <Route path="/product/:slug" element={<ProductDetailView />} />
            <Route path="/favorites" element={<FavoritesView />} />
            <Route path="/cart" element={<CartView />} />
            <Route path="/profile" element={<ProfileView />} />
            <Route path="/about" element={<AboutView />} />
            <Route path="/contact" element={<ContactView />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </StoreShell>
      </CartProvider>
    </StoreProvider>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <I18nProvider>
          <ToastProvider>
            <BrowserRouter>
              <Routes>
                <Route
                  path="/admin/*"
                  element={
                    <Suspense
                      fallback={
                        <div className="mx-auto max-w-5xl p-6">
                          <AdminSkeleton />
                        </div>
                      }
                    >
                      <AdminGuard />
                    </Suspense>
                  }
                />
                <Route path="/*" element={<StorefrontRoutes />} />
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
export default App;
