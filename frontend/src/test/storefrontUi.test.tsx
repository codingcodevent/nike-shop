import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/shared/i18n/useI18n";
import { ThemeProvider } from "@/shared/telegram/ThemeProvider";
import { ToastProvider } from "@/shared/ui/Toast";
import { CartProvider } from "@/features/cart/CartContext";
import { HomeView } from "@/features/store/HomeView";
import { StoreProvider } from "@/features/store/StoreContext";

function renderHome() {
  return render(
    <ThemeProvider>
      <I18nProvider>
        <ToastProvider>
          <MemoryRouter>
            <StoreProvider>
              <CartProvider>
                <HomeView />
              </CartProvider>
            </StoreProvider>
          </MemoryRouter>
        </ToastProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}

describe("HomeView search and brand filtering", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Offline test fallback"))
    );
  });

  it("renders fallback products after bootstrap fallback and filters by search", async () => {
    const user = userEvent.setup();
    renderHome();

    expect(await screen.findByText("Nike Air Force 1")).toBeInTheDocument();
    expect(screen.getByText("Adidas Samba")).toBeInTheDocument();

    const searchInput = screen.getByRole("searchbox");
    await user.type(searchInput, "Samba");

    expect(screen.getByText("Adidas Samba")).toBeInTheDocument();
    expect(screen.queryByText("Nike Air Force 1")).not.toBeInTheDocument();
  });

  it("shows empty state when no sneakers match query", async () => {
    const user = userEvent.setup();
    renderHome();

    await screen.findByText("Nike Air Force 1");
    await user.type(screen.getByRole("searchbox"), "NonExistentModelXYZ");

    expect(screen.getByText("Krossovka topilmadi")).toBeInTheDocument();
  });
});
