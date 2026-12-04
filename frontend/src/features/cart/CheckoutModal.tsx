import { useState, type FormEvent } from "react";
import { z } from "zod";
import { apiRequest, ApiError } from "@/shared/api/client";
import type { DeliveryMethod, Order } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import {
  getTelegramUser,
  hapticSuccess,
  sendTelegramOrderData,
} from "@/shared/telegram/tgClient";
import { GlassModal } from "@/shared/ui/GlassModal";
import { useToast } from "@/shared/ui/Toast";
import { formatMoney } from "@/shared/utils/format";
import { findProductByIdOrSlug } from "@/features/cart/cartPricing";
import { useCart } from "@/features/cart/CartContext";
import { useStore } from "@/features/store/StoreContext";

const checkoutSchema = z.object({
  name: z.string().trim().min(2),
  phone: z.string().trim().min(5),
  address: z.string().trim().min(2),
  delivery: z.enum(["courier", "pickup"]),
  note: z.string().trim().optional(),
});

interface CheckoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOrderConfirmed: (order: Order) => void;
  onOfflineFallback: (payload: unknown) => void;
}

function CheckoutFormBody({
  onOpenChange,
  onOrderConfirmed,
  onOfflineFallback,
}: Omit<CheckoutModalProps, "open">) {
  const { products, settings } = useStore();
  const { cart, appliedPromo, getTotalsForDelivery, clearCart, recordSubmittedOrder } =
    useCart();
  const { t } = useI18n();
  const { showToast } = useToast();

  const tgUser = getTelegramUser();
  const defaultName = tgUser.isReal
    ? `${tgUser.first_name}${tgUser.last_name ? ` ${tgUser.last_name}` : ""}`
    : "";

  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [delivery, setDelivery] = useState<DeliveryMethod>("courier");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeTotals = getTotalsForDelivery(delivery);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || isSubmitting) return;

    const parsed = checkoutSchema.safeParse({ name, phone, address, delivery, note });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "");
        if (key === "name") nextErrors.name = t("validationName");
        if (key === "phone") nextErrors.phone = t("validationPhone");
        if (key === "address") nextErrors.address = t("validationAddress");
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    const itemsPayload = cart.map((item) => {
      const p = findProductByIdOrSlug(products, item.productId) ?? products[0]!;
      const color = p.colors[item.colorIndex] ?? p.colors[0] ?? { name: "Default" };
      return {
        product_id: typeof p.id === "number" ? p.id : null,
        slug: p.slug || String(p.id),
        color: color.name,
        size: item.size,
        qty: item.qty,
      };
    });

    const apiBody = {
      customer_name: parsed.data.name,
      customer_phone: parsed.data.phone,
      customer_address: parsed.data.address,
      delivery_method: parsed.data.delivery,
      note: parsed.data.note ? parsed.data.note : null,
      promo_code: appliedPromo?.valid ? appliedPromo.code : null,
      items: itemsPayload,
    };

    try {
      const created = await apiRequest<Order>("/api/store/orders", {
        method: "POST",
        body: apiBody,
      });
      hapticSuccess();
      recordSubmittedOrder(created);
      clearCart();
      onOpenChange(false);
      onOrderConfirmed(created);
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        showToast(err.message, "error");
        setIsSubmitting(false);
        return;
      }

      // Offline fallback to Telegram WebApp.sendData
      const fallbackPayload = {
        action: "order",
        store: settings.store_name,
        currency: settings.currency,
        total: activeTotals.finalTotal,
        user: {
          id: tgUser.id,
          first_name: tgUser.first_name,
          username: tgUser.username,
        },
        customer: apiBody,
        items: itemsPayload,
      };
      hapticSuccess();
      const result = sendTelegramOrderData(fallbackPayload);
      clearCart();
      onOpenChange(false);
      if (!result.sentViaTelegram) {
        onOfflineFallback(fallbackPayload);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <label
            htmlFor="co-name"
            className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]"
          >
            {t("fullName")} *
          </label>
          <input
            id="co-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Azizbek Karimov"
            className="min-h-11 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3.5 text-[14px] text-[var(--text-color)] focus:border-[var(--text-color)] focus:outline-none"
          />
          {errors.name ? (
            <p className="mt-1 text-[12px] font-semibold text-[var(--danger-color)]">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="co-phone"
            className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]"
          >
            {t("phone")} *
          </label>
          <input
            id="co-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+998 90 123 45 67"
            className="min-h-11 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3.5 text-[14px] text-[var(--text-color)] focus:border-[var(--text-color)] focus:outline-none"
          />
          {errors.phone ? (
            <p className="mt-1 text-[12px] font-semibold text-[var(--danger-color)]">
              {errors.phone}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="co-address"
            className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]"
          >
            {t("address")} *
          </label>
          <input
            id="co-address"
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Tashkent, Chilonzor 7"
            className="min-h-11 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3.5 text-[14px] text-[var(--text-color)] focus:border-[var(--text-color)] focus:outline-none"
          />
          {errors.address ? (
            <p className="mt-1 text-[12px] font-semibold text-[var(--danger-color)]">
              {errors.address}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor="co-delivery"
            className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]"
          >
            {t("deliveryMethod")}
          </label>
          <select
            id="co-delivery"
            value={delivery}
            onChange={(e) => setDelivery(e.target.value as DeliveryMethod)}
            className="min-h-11 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3.5 text-[14px] text-[var(--text-color)] focus:border-[var(--text-color)] focus:outline-none"
          >
            <option value="courier">
              {t("courierDelivery")} (
              {activeTotals.deliveryFee > 0
                ? formatMoney(activeTotals.deliveryFee, settings)
                : t("free")}
              )
            </option>
            <option value="pickup">{t("storePickup")}</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="co-note"
            className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]"
          >
            {t("noteOptional")}
          </label>
          <textarea
            id="co-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("notePlaceholder")}
            className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3.5 py-2.5 text-[14px] text-[var(--text-color)] focus:border-[var(--text-color)] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--btn-color)] px-5 text-[14.5px] font-bold text-[var(--btn-text-color)] shadow-lg transition-transform active:scale-[0.98] disabled:opacity-60"
        >
          {isSubmitting
            ? t("submittingOrder")
            : `${t("sendToBot")} • ${formatMoney(activeTotals.finalTotal, settings)}`}
        </button>
      </form>
  );
}

export function CheckoutModal({
  open,
  onOpenChange,
  onOrderConfirmed,
  onOfflineFallback,
}: CheckoutModalProps) {
  const { t } = useI18n();
  return (
    <GlassModal
      open={open}
      onOpenChange={onOpenChange}
      title={t("checkoutSheetTitle")}
      variant="sheet"
    >
      {open ? (
        <CheckoutFormBody
          onOpenChange={onOpenChange}
          onOrderConfirmed={onOrderConfirmed}
          onOfflineFallback={onOfflineFallback}
        />
      ) : null}
    </GlassModal>
  );
}
