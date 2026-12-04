import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/shared/i18n/useI18n";
import { ThemeProvider } from "@/shared/telegram/ThemeProvider";
import { ToastProvider } from "@/shared/ui/Toast";
import { CartProvider } from "@/features/cart/CartContext";
import { CartView } from "@/features/cart/CartView";
import { StoreProvider } from "@/features/store/StoreContext";

function renderCart() {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          <MemoryRouter>
            <StoreProvider>
              <CartProvider>
                <CartView />
              </CartProvider>
            </StoreProvider>
          </MemoryRouter>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

describe("CartView and CheckoutModal validation", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline test")));
  });

  it("validates required checkout fields inline with Zod", async () => {
    const user = userEvent.setup();
    renderCart();

    // Seeded default cart has 3 items
    const checkoutBtn = await screen.findByRole("button", { name: /Buyurtma berish/i });
    await user.click(checkoutBtn);

    // Submit empty form inside modal
    const submitBtn = await screen.findByRole("button", { name: /Buyurtma berish •/i });
    await user.click(submitBtn);

    expect(
      await screen.findByText(/kamida 2 ta harfdan iborat ism/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/to'g'ri telefon raqamini kiriting/i)).toBeInTheDocument();
    expect(screen.getByText(/yetkazib berish manzilini kiriting/i)).toBeInTheDocument();
  });

  it("deduplicates seeded slug cart item when adding same product by numeric id", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({
          products: [
            {
              id: 1,
              slug: "af1-07",
              name: "Nike Air Force 1 '07",
              shortName: "Nike Air Force 1",
              brand: "nike",
              price: 129,
              originalPrice: null,
              discountPercent: 0,
              rating: 4.8,
              reviews: 124,
              trending: true,
              categories: ["all"],
              sizes: [42],
              description: { en: "Classic", uz: "Klassik" },
              colors: [{ name: "Light Bone", hex: "#d6d1c4", image: "/assets/images/sneaker-af1-bone.jpg" }],
              primaryImage: "/assets/images/sneaker-af1-bone.jpg",
              stockQty: 10,
              isActive: true,
            },
          ],
          brands: [],
          categories: [],
          settings: {
            store_name: "ATLETE TREND",
            currency: "EUR",
            currency_symbol: "€",
            delivery_fee: 0,
            free_delivery_threshold: 0,
            contact_phone: "+998",
            instagram_handle: "@atlete",
            store_address: "Tashkent",
          },
          viewer_role: "customer",
        }),
      })
    );

    renderCart();
    // Only af1-07 survives filter against returned products (seeded default has af1-07 colorIndex=0 size=42 qty=1)
    expect(await screen.findByText(/Savatingiz \(1\)/i)).toBeInTheDocument();
    const plusBtn = screen.getByRole("button", { name: "Increase quantity" });
    await user.click(plusBtn);
    expect(await screen.findByText(/Savatingiz \(2\)/i)).toBeInTheDocument();
  });
});
