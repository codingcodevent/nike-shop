import { describe, expect, it } from "vitest";
import { calculateCartTotals } from "@/features/cart/cartPricing";
import { FALLBACK_PRODUCTS, FALLBACK_SETTINGS } from "@/shared/config/fallbackData";

describe("calculateCartTotals", () => {
  it("computes subtotal and free delivery when delivery_fee is 0", () => {
    const res = calculateCartTotals({
      cart: [
        { productId: "af1-07", colorIndex: 0, size: 42, qty: 2 },
        { productId: "nb-530", colorIndex: 0, size: 40, qty: 1 },
      ],
      products: FALLBACK_PRODUCTS,
      appliedPromo: null,
      settings: FALLBACK_SETTINGS,
      deliveryMethod: "courier",
    });

    expect(res.itemCount).toBe(3);
    expect(res.subtotal).toBe(129 * 2 + 139);
    expect(res.promoDiscount).toBe(0);
    expect(res.deliveryFee).toBe(0);
    expect(res.finalTotal).toBe(397);
  });

  it("applies percentage promo and respects free_delivery_threshold", () => {
    const res = calculateCartTotals({
      cart: [{ productId: "af1-07", colorIndex: 0, size: 41, qty: 1 }],
      products: FALLBACK_PRODUCTS,
      appliedPromo: {
        valid: true,
        code: "SALE20",
        discount_type: "percent",
        discount_value: 20,
        discount_amount: 25.8,
        final_total: 103.2,
        message: "Applied",
      },
      settings: { delivery_fee: 10, free_delivery_threshold: 120 },
      deliveryMethod: "courier",
    });

    expect(res.subtotal).toBe(129);
    expect(res.promoDiscount).toBe(25.8);
    expect(res.afterDiscount).toBe(103.2);
    expect(res.deliveryFee).toBe(10);
    expect(res.finalTotal).toBe(113.2);
  });

  it("waives delivery fee for store pickup", () => {
    const res = calculateCartTotals({
      cart: [{ productId: "adilette-slide", colorIndex: 0, size: 40, qty: 1 }],
      products: FALLBACK_PRODUCTS,
      appliedPromo: null,
      settings: { delivery_fee: 15, free_delivery_threshold: 100 },
      deliveryMethod: "pickup",
    });

    expect(res.deliveryFee).toBe(0);
    expect(res.finalTotal).toBe(49);
  });
});
