import { ArrowRight, Minus, Plus, ShoppingCart, Tag, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Order } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { haptic, setTelegramMainButton } from "@/shared/telegram/tgClient";
import { EmptyState } from "@/shared/ui/EmptyState";
import { GlassModal } from "@/shared/ui/GlassModal";
import { formatMoney, resolveAssetUrl } from "@/shared/utils/format";
import { findProductByIdOrSlug } from "@/features/cart/cartPricing";
import { CheckoutModal } from "@/features/cart/CheckoutModal";
import { useCart } from "@/features/cart/CartContext";
import { useStore } from "@/features/store/StoreContext";

export function CartView() {
  const navigate = useNavigate();
  const { products, settings } = useStore();
  const {
    cart,
    appliedPromo,
    totals,
    updateQty,
    removeItem,
    clearCart,
    applyPromo,
    removePromo,
  } = useCart();
  const { t } = useI18n();

  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [offlinePayload, setOfflinePayload] = useState<unknown | null>(null);

  useEffect(() => {
    if (cart.length > 0 && !checkoutOpen) {
      setTelegramMainButton({
        visible: true,
        text: `${t("tgMainBtnCheckout")} • ${formatMoney(totals.finalTotal, settings)}`,
        onClick: () => setCheckoutOpen(true),
      });
    } else {
      setTelegramMainButton({ visible: false });
    }
    return () => setTelegramMainButton({ visible: false });
  }, [cart.length, checkoutOpen, totals.finalTotal, settings, t]);

  const handleApplyPromo = async (e: FormEvent) => {
    e.preventDefault();
    if (!promoCodeInput.trim() || promoBusy) return;
    setPromoBusy(true);
    try {
      await applyPromo(promoCodeInput);
    } finally {
      setPromoBusy(false);
    }
  };

  return (
    <>
      {cart.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="h-6 w-6" aria-hidden="true" />}
          title={t("emptyCartTitle")}
          description={t("emptyCartDesc")}
          actionLabel={t("browseSneakers")}
          onAction={() => navigate("/shop")}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-start md:gap-8">
          {/* Left Column: Cart Items */}
          <div className="space-y-3 md:col-span-7">
            <div className="hidden items-center justify-between md:flex">
              <h2 className="text-[20px] font-extrabold tracking-tight">
                {t("cartTitle")} ({totals.itemCount})
              </h2>
              <button
                type="button"
                onClick={clearCart}
                className="min-h-10 rounded-full px-3 text-[13px] font-semibold text-[var(--hint-color)] hover:bg-[var(--secondary-bg)] hover:text-[var(--text-color)]"
              >
                {t("clearAll")}
              </button>
            </div>

            {cart.map((item, idx) => {
              const product = findProductByIdOrSlug(products, item.productId) ?? products[0];
              if (!product) return null;
              const color = product.colors[item.colorIndex] ?? product.colors[0];

              return (
                <div
                  key={`${product.slug}-${item.colorIndex}-${item.size}-${idx}`}
                  className="flex items-center gap-3 rounded-[20px] bg-[var(--secondary-bg)] p-3"
                >
                  <Link
                    to={`/product/${product.slug}`}
                    className="h-20 w-20 shrink-0 overflow-hidden rounded-[14px] bg-[var(--media-bg)]"
                  >
                    <img
                      src={resolveAssetUrl(color?.image || product.primaryImage)}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/product/${product.slug}`}
                          className="block truncate text-[14.5px] font-bold text-[var(--text-color)] hover:underline"
                        >
                          {product.name}
                        </Link>
                        <p className="mt-0.5 text-[12px] text-[var(--hint-color)]">
                          {color?.name || "Default"} • EU {item.size}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        aria-label={`Remove ${product.name}`}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--hint-color)] hover:bg-[var(--border-subtle)] hover:text-[var(--danger-color)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[15px] font-extrabold tabular-nums text-[var(--text-color)]">
                        {formatMoney(product.price * item.qty, settings)}
                      </span>

                      <div className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-color)] px-1.5">
                        <button
                          type="button"
                          onClick={() => updateQty(idx, -1)}
                          aria-label="Decrease quantity"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-color)] hover:bg-[var(--secondary-bg)]"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-5 text-center text-[13px] font-bold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(idx, 1)}
                          aria-label="Increase quantity"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-color)] hover:bg-[var(--secondary-bg)]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Column: Promo & Order Summary */}
          <aside className="rounded-[26px] bg-[var(--secondary-bg)] p-5 md:sticky md:top-24 md:col-span-5">
            <h3 className="mb-3.5 text-[16px] font-bold text-[var(--text-color)]">
              {t("orderSummary")}
            </h3>

            {appliedPromo?.valid ? (
              <div className="mb-3.5 flex items-center justify-between gap-2 rounded-[14px] bg-emerald-500/12 px-3.5 py-2.5 text-[13px] font-semibold text-[var(--success-color)]">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Tag className="h-4 w-4" aria-hidden="true" />
                  {appliedPromo.code} • -{formatMoney(totals.promoDiscount, settings)}
                </span>
                <button
                  type="button"
                  onClick={removePromo}
                  className="text-[12px] font-bold underline"
                >
                  {t("removePromo")}
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyPromo} className="mb-3.5 flex gap-2">
                <input
                  type="text"
                  value={promoCodeInput}
                  onChange={(e) => setPromoCodeInput(e.target.value)}
                  placeholder={t("promoPlaceholder")}
                  aria-label={t("promoPlaceholder")}
                  autoComplete="off"
                  className="min-h-11 min-w-0 flex-1 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13px] font-semibold uppercase text-[var(--text-color)] focus:border-[var(--text-color)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={promoBusy}
                  className="min-h-11 rounded-[12px] bg-[var(--btn-color)] px-4 text-[13px] font-bold text-[var(--btn-text-color)] disabled:opacity-60"
                >
                  {t("applyPromo")}
                </button>
              </form>
            )}

            <div className="space-y-2 text-[13.5px] tabular-nums">
              <div className="flex items-center justify-between text-[var(--hint-color)]">
                <span>{t("subtotal")}</span>
                <strong className="font-semibold text-[var(--text-color)]">
                  {formatMoney(totals.subtotal, settings)}
                </strong>
              </div>

              {totals.promoDiscount > 0 ? (
                <div className="flex items-center justify-between text-[var(--success-color)]">
                  <span>{t("promoDiscount")}</span>
                  <strong className="font-bold">
                    -{formatMoney(totals.promoDiscount, settings)}
                  </strong>
                </div>
              ) : null}

              <div className="flex items-center justify-between text-[var(--hint-color)]">
                <span>{t("shipping")}</span>
                <strong className="font-semibold text-[var(--text-color)]">
                  {totals.deliveryFee > 0 ? formatMoney(totals.deliveryFee, settings) : t("free")}
                </strong>
              </div>
            </div>

            <div className="my-3.5 h-px bg-[var(--border-subtle)]" />

            <div className="mb-4 flex items-center justify-between text-[17px] font-extrabold tabular-nums">
              <span>{t("total")}</span>
              <span>{formatMoney(totals.finalTotal, settings)}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                haptic("light");
                setCheckoutOpen(true);
              }}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--btn-color)] px-5 text-[14.5px] font-bold text-[var(--btn-text-color)] shadow-lg transition-transform active:scale-[0.98]"
            >
              <span>{t("checkout")}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </aside>
        </div>
      )}

      <CheckoutModal
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        onOrderConfirmed={(order) => setConfirmedOrder(order)}
        onOfflineFallback={(payload) => setOfflinePayload(payload)}
      />

      {/* Order Confirmation Modal */}
      <GlassModal
        open={Boolean(confirmedOrder)}
        onOpenChange={(open) => {
          if (!open) setConfirmedOrder(null);
        }}
        title={t("orderConfirmedTitle")}
        variant="sheet"
      >
        {confirmedOrder ? (
          <div className="space-y-4">
            <p className="text-[13.5px] text-[var(--hint-color)]">{t("orderConfirmedSub")}</p>
            <div className="overflow-hidden rounded-[18px] bg-[var(--secondary-bg)]">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3 text-[14px]">
                <span className="font-semibold text-[var(--hint-color)]">
                  {t("orderNumberLabel")}
                </span>
                <strong className="font-extrabold">{confirmedOrder.order_number}</strong>
              </div>
              <div className="flex items-center justify-between px-4 py-3 text-[14px] tabular-nums">
                <span className="font-semibold text-[var(--hint-color)]">{t("total")}</span>
                <strong className="font-extrabold">
                  {formatMoney(confirmedOrder.total_amount, settings)}
                </strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmedOrder(null)}
              className="min-h-12 w-full rounded-full bg-[var(--btn-color)] text-[14.5px] font-bold text-[var(--btn-text-color)]"
            >
              {t("done")}
            </button>
          </div>
        ) : null}
      </GlassModal>

      {/* Offline Browser Preview Payload Modal */}
      <GlassModal
        open={Boolean(offlinePayload)}
        onOpenChange={(open) => {
          if (!open) setOfflinePayload(null);
        }}
        title={t("orderSentTitle")}
        variant="sheet"
      >
        <div className="space-y-4">
          <p className="text-[13px] text-[var(--hint-color)]">{t("orderSentNote")}</p>
          <pre className="max-h-60 overflow-auto rounded-[16px] bg-[var(--secondary-bg)] p-3.5 text-[11.5px] text-[var(--text-color)]">
            {JSON.stringify(offlinePayload, null, 2)}
          </pre>
          <button
            type="button"
            onClick={() => setOfflinePayload(null)}
            className="min-h-12 w-full rounded-full bg-[var(--btn-color)] text-[14.5px] font-bold text-[var(--btn-text-color)]"
          >
            {t("done")}
          </button>
        </div>
      </GlassModal>
    </>
  );
}
