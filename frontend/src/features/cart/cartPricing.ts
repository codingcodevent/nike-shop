import type {
  CartItem,
  DeliveryMethod,
  Product,
  PromoValidationResponse,
  StoreSettings,
} from "@/shared/api/types";

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  promoDiscount: number;
  afterDiscount: number;
  deliveryFee: number;
  finalTotal: number;
}

export function findProductByIdOrSlug(
  products: Product[],
  idOrSlug: number | string
): Product | undefined {
  const key = String(idOrSlug);
  return products.find((p) => String(p.id) === key || String(p.slug) === key);
}

/**
 * Compute cart subtotal, promo discount, delivery fee, and final total.
 * Mirrors backend OrderRepository pricing rules.
 */
export function calculateCartTotals(params: {
  cart: CartItem[];
  products: Product[];
  appliedPromo: PromoValidationResponse | null;
  settings: Pick<StoreSettings, "delivery_fee" | "free_delivery_threshold">;
  deliveryMethod?: DeliveryMethod;
}): CartTotals {
  const { cart, products, appliedPromo, settings, deliveryMethod = "courier" } = params;

  let itemCount = 0;
  let subtotal = 0;

  for (const item of cart) {
    itemCount += item.qty;
    const product = findProductByIdOrSlug(products, item.productId) ?? products[0];
    if (product) {
      subtotal += Number(product.price) * item.qty;
    }
  }

  subtotal = Number(subtotal.toFixed(2));

  let promoDiscount = 0;
  if (appliedPromo?.valid) {
    if (appliedPromo.discount_type === "percent") {
      promoDiscount = (subtotal * Number(appliedPromo.discount_value || 0)) / 100;
    } else {
      promoDiscount = Number(appliedPromo.discount_value || 0);
    }
    promoDiscount = Math.min(subtotal, Number(promoDiscount.toFixed(2)));
  }

  const afterDiscount = Math.max(0, Number((subtotal - promoDiscount).toFixed(2)));

  let deliveryFee = 0;
  const baseFee = Number(settings.delivery_fee || 0);
  const threshold = Number(settings.free_delivery_threshold || 0);
  if (deliveryMethod === "courier" && baseFee > 0) {
    if (threshold <= 0 || afterDiscount < threshold) {
      deliveryFee = Number(baseFee.toFixed(2));
    }
  }

  const finalTotal = Number((afterDiscount + deliveryFee).toFixed(2));

  return {
    itemCount,
    subtotal,
    promoDiscount,
    afterDiscount,
    deliveryFee,
    finalTotal,
  };
}
