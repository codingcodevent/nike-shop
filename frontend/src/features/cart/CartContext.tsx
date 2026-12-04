import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiRequest, ApiError } from "@/shared/api/client";
import type {
  CartItem,
  DeliveryMethod,
  Order,
  Product,
  PromoValidationResponse,
} from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { getTelegramInitData, haptic, hapticSuccess } from "@/shared/telegram/tgClient";
import { useToast } from "@/shared/ui/Toast";
import {
  loadOrSeedStorage,
  writeStorageJson,
} from "@/shared/utils/storage";
import { useStore } from "@/features/store/StoreContext";
import {
  calculateCartTotals,
  findProductByIdOrSlug,
  type CartTotals,
} from "@/features/cart/cartPricing";

const STORAGE_KEYS = {
  CART: "atlete_cart_v1",
  FAVS: "atlete_favs_v1",
  ORDERS: "atlete_orders_v1",
} as const;

const DEFAULT_CART: CartItem[] = [
  { productId: "af1-07", colorIndex: 0, size: 42, qty: 1 },
  { productId: "nb-530", colorIndex: 0, size: 40, qty: 1 },
  { productId: "campus-00s", colorIndex: 0, size: 41, qty: 1 },
];

const DEFAULT_FAVS: Array<number | string> = [
  "dunk-low",
  "nb-2002r",
  "samba-og",
  "airmax-270",
  "af1-07",
  "nb-530",
];

interface CartContextValue {
  cart: CartItem[];
  favorites: Array<number | string>;
  orders: Order[];
  appliedPromo: PromoValidationResponse | null;
  totals: CartTotals;
  getTotalsForDelivery: (deliveryMethod: DeliveryMethod) => CartTotals;
  addToCart: (productId: number | string, colorIndex: number, size: number, qty: number) => void;
  updateQty: (index: number, delta: number) => void;
  removeItem: (index: number) => void;
  clearCart: () => void;
  toggleFavorite: (productId: number | string) => void;
  isFavorite: (product: Product) => boolean;
  applyPromo: (code: string) => Promise<void>;
  removePromo: () => void;
  recordSubmittedOrder: (order: Order) => void;
  refreshMyOrders: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { products, settings, isLoading, trackProductEvent } = useStore();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [rawCart, setCart] = useState<CartItem[]>(() =>
    loadOrSeedStorage<CartItem[]>(STORAGE_KEYS.CART, DEFAULT_CART)
  );
  const [favorites, setFavorites] = useState<Array<number | string>>(() =>
    loadOrSeedStorage<Array<number | string>>(STORAGE_KEYS.FAVS, DEFAULT_FAVS)
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    loadOrSeedStorage<Order[]>(STORAGE_KEYS.ORDERS, [])
  );
  const [appliedPromo, setAppliedPromo] = useState<PromoValidationResponse | null>(null);

  // Exclude items referencing archived/deleted products once API catalog finishes loading
  const cart = useMemo(() => {
    if (isLoading || products.length === 0) return rawCart;
    return rawCart.filter((item) => Boolean(findProductByIdOrSlug(products, item.productId)));
  }, [rawCart, isLoading, products]);

  const getTotalsForDelivery = useCallback(
    (deliveryMethod: DeliveryMethod) =>
      calculateCartTotals({
        cart,
        products,
        appliedPromo,
        settings,
        deliveryMethod,
      }),
    [cart, products, appliedPromo, settings]
  );

  const totals = useMemo(() => getTotalsForDelivery("courier"), [getTotalsForDelivery]);

  const addToCart = useCallback(
    (productId: number | string, colorIndex: number, size: number, qty: number) => {
      const targetProd = findProductByIdOrSlug(products, productId);
      setCart((prev) => {
        const next = [...prev];
        const existingIdx = next.findIndex((item) => {
          if (item.colorIndex !== colorIndex || item.size !== size) return false;
          if (String(item.productId) === String(productId)) return true;
          if (!targetProd) return false;
          const itemProd = findProductByIdOrSlug(products, item.productId);
          return Boolean(itemProd && itemProd.slug === targetProd.slug);
        });
        if (existingIdx >= 0 && next[existingIdx]) {
          next[existingIdx] = { ...next[existingIdx], qty: next[existingIdx].qty + qty };
        } else {
          next.push({ productId: targetProd ? targetProd.slug : productId, colorIndex, size, qty });
        }
        writeStorageJson(STORAGE_KEYS.CART, next);
        return next;
      });
      trackProductEvent(productId, "cart_add");
      hapticSuccess();
      showToast(t("addedToCart"), "success");
    },
    [products, trackProductEvent, showToast, t]
  );

  const updateQty = useCallback(
    (index: number, delta: number) => {
      haptic("light");
      setCart((prev) => {
        const base =
          isLoading || products.length === 0
            ? prev
            : prev.filter((it) => Boolean(findProductByIdOrSlug(products, it.productId)));
        const item = base[index];
        if (!item) return base;
        const nextQty = item.qty + delta;
        let next: CartItem[];
        if (nextQty <= 0) {
          next = base.filter((_, idx) => idx !== index);
          showToast(t("removedFromCart"));
        } else {
          next = base.map((it, idx) => (idx === index ? { ...it, qty: nextQty } : it));
        }
        writeStorageJson(STORAGE_KEYS.CART, next);
        return next;
      });
    },
    [isLoading, products, showToast, t]
  );

  const removeItem = useCallback(
    (index: number) => {
      haptic("light");
      setCart((prev) => {
        const base =
          isLoading || products.length === 0
            ? prev
            : prev.filter((it) => Boolean(findProductByIdOrSlug(products, it.productId)));
        const next = base.filter((_, idx) => idx !== index);
        writeStorageJson(STORAGE_KEYS.CART, next);
        return next;
      });
      showToast(t("removedFromCart"));
    },
    [isLoading, products, showToast, t]
  );

  const clearCart = useCallback(() => {
    haptic("light");
    setCart([]);
    setAppliedPromo(null);
    writeStorageJson(STORAGE_KEYS.CART, []);
  }, []);

  const isFavorite = useCallback(
    (product: Product) =>
      favorites.some(
        (fid) => String(fid) === String(product.id) || String(fid) === String(product.slug)
      ),
    [favorites]
  );

  const toggleFavorite = useCallback(
    (productId: number | string) => {
      haptic("light");
      const prod = findProductByIdOrSlug(products, productId);
      const targetKey = prod ? prod.id : productId;

      setFavorites((prev) => {
        const exists = prev.some(
          (fid) =>
            String(fid) === String(targetKey) || (prod && String(fid) === String(prod.slug))
        );
        const next = exists
          ? prev.filter(
              (fid) =>
                String(fid) !== String(targetKey) && (!prod || String(fid) !== String(prod.slug))
            )
          : [...prev, targetKey];
        writeStorageJson(STORAGE_KEYS.FAVS, next);
        return next;
      });
    },
    [products]
  );

  const applyPromo = useCallback(
    async (rawCode: string) => {
      const code = rawCode.trim().toUpperCase();
      if (!code) return;
      try {
        const data = await apiRequest<PromoValidationResponse>("/api/store/promo/validate", {
          method: "POST",
          body: { code, subtotal: totals.subtotal },
        });
        if (!data.valid) {
          setAppliedPromo(null);
          showToast(data.message, "error");
          return;
        }
        setAppliedPromo(data);
        hapticSuccess();
        showToast(data.message, "success");
      } catch (err) {
        setAppliedPromo(null);
        showToast(err instanceof ApiError ? err.message : "Promo kodni tekshirib bo'lmadi", "error");
      }
    },
    [totals.subtotal, showToast]
  );

  const removePromo = useCallback(() => {
    setAppliedPromo(null);
  }, []);

  const recordSubmittedOrder = useCallback((order: Order) => {
    setOrders((prev) => {
      const next = [order, ...prev].slice(0, 10);
      writeStorageJson(STORAGE_KEYS.ORDERS, next);
      return next;
    });
  }, []);

  const refreshMyOrders = useCallback(async () => {
    if (!getTelegramInitData()) return;
    try {
      const list = await apiRequest<Order[]>("/api/store/orders/my");
      setOrders(list);
    } catch {
      // Non-fatal outside Telegram
    }
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      favorites,
      orders,
      appliedPromo,
      totals,
      getTotalsForDelivery,
      addToCart,
      updateQty,
      removeItem,
      clearCart,
      toggleFavorite,
      isFavorite,
      applyPromo,
      removePromo,
      recordSubmittedOrder,
      refreshMyOrders,
    }),
    [
      cart,
      favorites,
      orders,
      appliedPromo,
      totals,
      getTotalsForDelivery,
      addToCart,
      updateQty,
      removeItem,
      clearCart,
      toggleFavorite,
      isFavorite,
      applyPromo,
      removePromo,
      recordSubmittedOrder,
      refreshMyOrders,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
