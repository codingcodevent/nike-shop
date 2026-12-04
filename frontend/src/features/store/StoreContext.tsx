import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiRequest } from "@/shared/api/client";
import type {
  Brand,
  Category,
  Product,
  SortMode,
  StaffRole,
  StoreBootstrapResponse,
  StoreSettings,
} from "@/shared/api/types";
import {
  FALLBACK_BRANDS,
  FALLBACK_CATEGORIES,
  FALLBACK_PRODUCTS,
  FALLBACK_SETTINGS,
} from "@/shared/config/fallbackData";
import { readStorageString, writeStorageString } from "@/shared/utils/storage";
import { findProductByIdOrSlug } from "@/features/cart/cartPricing";

const ONBOARDED_KEY = "atlete_onboarded_v1";

interface StoreContextValue {
  products: Product[];
  brands: Brand[];
  categories: Category[];
  settings: StoreSettings;
  viewerRole: StaffRole;
  isLoading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  activeBrand: string;
  setActiveBrand: (brandSlug: string) => void;
  sortBy: SortMode;
  setSortBy: (sort: SortMode) => void;
  showOnboarding: boolean;
  completeOnboarding: () => void;
  replayOnboarding: () => void;
  findProduct: (idOrSlug: number | string) => Product | undefined;
  trackProductEvent: (productId: number | string, eventType: "view" | "cart_add") => void;
  refreshCatalog: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function sortProductList(list: Product[], sortBy: SortMode): Product[] {
  const copy = [...list];
  if (sortBy === "price-asc") {
    copy.sort((a, b) => a.price - b.price);
  } else if (sortBy === "price-desc") {
    copy.sort((a, b) => b.price - a.price);
  } else if (sortBy === "rating") {
    copy.sort((a, b) => b.rating - a.rating);
  }
  return copy;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<Product[]>(FALLBACK_PRODUCTS);
  const [brands, setBrands] = useState<Brand[]>(FALLBACK_BRANDS);
  const [categories, setCategories] = useState<Category[]>(FALLBACK_CATEGORIES);
  const [settings, setSettings] = useState<StoreSettings>(FALLBACK_SETTINGS);
  const [viewerRole, setViewerRole] = useState<StaffRole>("customer");
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeBrand, setActiveBrand] = useState("all");
  const [sortBy, setSortBy] = useState<SortMode>("featured");
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => readStorageString(ONBOARDED_KEY) !== "1"
  );

  const refreshCatalog = useCallback(async () => {
    try {
      const payload = await apiRequest<StoreBootstrapResponse>("/api/store/bootstrap");
      if (Array.isArray(payload.brands) && payload.brands.length > 0) {
        setBrands(payload.brands);
      }
      if (Array.isArray(payload.categories) && payload.categories.length > 0) {
        setCategories(payload.categories);
      }
      if (Array.isArray(payload.products)) {
        setProducts(payload.products);
      }
      if (payload.settings) {
        setSettings(payload.settings);
      }
      if (payload.viewer_role) {
        setViewerRole(payload.viewer_role);
      }
    } catch {
      // Keep bundled fallback catalog gracefully when offline
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiRequest<StoreBootstrapResponse>("/api/store/bootstrap")
      .then((payload) => {
        if (cancelled) return;
        if (Array.isArray(payload.brands) && payload.brands.length > 0) {
          setBrands(payload.brands);
        }
        if (Array.isArray(payload.categories) && payload.categories.length > 0) {
          setCategories(payload.categories);
        }
        if (Array.isArray(payload.products)) {
          setProducts(payload.products);
        }
        if (payload.settings) {
          setSettings(payload.settings);
        }
        if (payload.viewer_role) {
          setViewerRole(payload.viewer_role);
        }
      })
      .catch(() => {
        // Keep bundled fallback catalog gracefully when offline
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const completeOnboarding = useCallback(() => {
    writeStorageString(ONBOARDED_KEY, "1");
    setShowOnboarding(false);
  }, []);

  const replayOnboarding = useCallback(() => {
    setShowOnboarding(true);
  }, []);

  const findProduct = useCallback(
    (idOrSlug: number | string) => findProductByIdOrSlug(products, idOrSlug),
    [products]
  );

  const trackProductEvent = useCallback(
    (productId: number | string, eventType: "view" | "cart_add") => {
      void apiRequest("/api/store/events", {
        method: "POST",
        body: { product_id: productId, event_type: eventType },
      }).catch(() => {});
    },
    []
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      products,
      brands,
      categories,
      settings,
      viewerRole,
      isLoading,
      searchQuery,
      setSearchQuery,
      activeBrand,
      setActiveBrand,
      sortBy,
      setSortBy,
      showOnboarding,
      completeOnboarding,
      replayOnboarding,
      findProduct,
      trackProductEvent,
      refreshCatalog,
    }),
    [
      products,
      brands,
      categories,
      settings,
      viewerRole,
      isLoading,
      searchQuery,
      activeBrand,
      sortBy,
      showOnboarding,
      completeOnboarding,
      replayOnboarding,
      findProduct,
      trackProductEvent,
      refreshCatalog,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
