import { useState, type FormEvent } from "react";
import type { ProductAdmin } from "@/shared/api/types";
import { GlassModal } from "@/shared/ui/GlassModal";
import { useToast } from "@/shared/ui/Toast";
import { formatMoney } from "@/shared/utils/format";
import { useAdmin } from "@/features/admin/AdminContext";

interface DiscountModalProps {
  product: ProductAdmin | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}

function DiscountForm({
  product,
  onOpenChange,
  onSaved,
}: {
  product: ProductAdmin;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}) {
  const { storeSettings, adminFetch } = useAdmin();
  const { showToast } = useToast();
  const [pct, setPct] = useState(product.discountPercent || 0);
  const [newPrice, setNewPrice] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await adminFetch(`/api/admin/products/${product.id}/discount`, {
        method: "PATCH",
        body: {
          discount_percent: Number(pct || 0),
          new_price: newPrice.trim() ? Number(newPrice) : null,
        },
      });
      onOpenChange(false);
      showToast("Skidka yangilandi", "success");
      await onSaved();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to update discount", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      <p className="m-0 text-[13px] text-[var(--hint-color)] tabular-nums">
        Joriy narx:{" "}
        <strong className="text-[var(--text-color)]">
          {formatMoney(product.price, storeSettings)}
        </strong>
        {product.originalPrice
          ? ` (Asl narx: ${formatMoney(product.originalPrice, storeSettings)})`
          : ""}
      </p>

      <div className="flex flex-wrap gap-1.5">
        {[0, 10, 15, 20, 30, 50].map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => {
              setPct(val);
              setNewPrice("");
            }}
            className={`min-h-9 rounded-full border px-3 text-[12px] font-bold ${
              pct === val && !newPrice
                ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                : "border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--text-color)]"
            }`}
          >
            {val === 0 ? "Skidkani olib tashlash" : `-${val}%`}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="df-pct" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
          Chegirma foizi (%)
        </label>
        <input
          id="df-pct"
          type="number"
          min={0}
          max={95}
          value={pct}
          onChange={(e) => setPct(Number(e.target.value))}
          className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
        />
      </div>

      <div>
        <label
          htmlFor="df-price"
          className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]"
        >
          Yoki aniq yangi narx (ixtiyoriy)
        </label>
        <input
          id="df-price"
          type="number"
          step="0.01"
          min="0.01"
          value={newPrice}
          onChange={(e) => setNewPrice(e.target.value)}
          placeholder="Masalan: 99.00"
          className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="min-h-11 w-full rounded-[12px] bg-[var(--btn-color)] text-[14px] font-bold text-[var(--btn-text-color)] disabled:opacity-60"
      >
        Skidkani qo'llash
      </button>
    </form>
  );
}

export function DiscountModal({ product, onOpenChange, onSaved }: DiscountModalProps) {
  return (
    <GlassModal
      open={Boolean(product)}
      onOpenChange={onOpenChange}
      title={product ? `Skidka: ${product.name}` : ""}
      variant="dialog"
    >
      {product ? (
        <DiscountForm
          key={product.id}
          product={product}
          onOpenChange={onOpenChange}
          onSaved={onSaved}
        />
      ) : null}
    </GlassModal>
  );
}
