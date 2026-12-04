import { useEffect, useState } from "react";
import type { Order, OrderStatus } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { AdminSkeleton } from "@/shared/ui/Skeleton";
import { useToast } from "@/shared/ui/Toast";
import { formatMoney } from "@/shared/utils/format";
import { useAdmin } from "@/features/admin/AdminContext";

const ORDER_STATUSES: OrderStatus[] = ["new", "confirmed", "delivering", "completed", "cancelled"];

export function OrdersTab() {
  const { storeSettings, adminFetch } = useAdmin();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<"all" | OrderStatus>("all");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    adminFetch<Order[]>(`/api/admin/orders?status=${encodeURIComponent(filter)}`)
      .then((list) => {
        if (!cancelled) setOrders(list);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : "Failed to load orders", "error");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminFetch, filter, showToast]);

  const statusLabelMap: Record<string, string> = {
    all: "Barchasi",
    new: t("adminStatusNew"),
    confirmed: t("adminStatusConfirmed"),
    delivering: t("adminStatusDelivering"),
    completed: t("adminStatusCompleted"),
    cancelled: t("adminStatusCancelled"),
  };

  const handleStatusChange = async (orderId: number | undefined, nextStatus: string) => {
    if (!orderId) return;
    try {
      const updated = await adminFetch<Order>(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        body: { status: nextStatus, notify_customer: true },
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      showToast("Buyurtma holati yangilandi", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Status update failed", "error");
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {(["all", ...ORDER_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`min-h-9 rounded-full border px-3 text-[12px] font-bold transition-colors ${
                filter === st
                  ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                  : "border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--text-color)]"
              }`}
            >
              {statusLabelMap[st] || st}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <AdminSkeleton />
      ) : orders.length === 0 ? (
        <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-6 text-center text-[13.5px] text-[var(--hint-color)]">
          {t("adminNoData")}
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <div
              key={o.id ?? o.order_number}
              className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs"
            >
              <div className="mb-2.5 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[14.5px] font-extrabold">
                    {o.order_number} • {o.customer_name} ({o.customer_phone})
                  </div>
                  <div className="mt-0.5 text-[12px] text-[var(--hint-color)]">
                    {o.customer_address} •{" "}
                    {o.delivery_method === "courier" ? "Kuryer" : "Olib ketish"}
                    {o.promo_code_text
                      ? ` • Promo: ${o.promo_code_text} (-${formatMoney(o.discount_amount, storeSettings)})`
                      : ""}
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <strong className="text-[16px] font-extrabold tabular-nums">
                    {formatMoney(o.total_amount, storeSettings)}
                  </strong>
                  <select
                    value={o.status}
                    onChange={(e) => void handleStatusChange(o.id, e.target.value)}
                    aria-label={`Order ${o.order_number} status`}
                    className="min-h-10 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13px] font-semibold"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {statusLabelMap[st] || st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="text-[12.5px] text-[var(--hint-color)]">
                {o.items
                  .map((it) => `${it.product_name} (${it.color_name}, ${it.size}) × ${it.qty}`)
                  .join(" • ")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
