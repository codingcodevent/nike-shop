import { Plus, Trash2 } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import type { ColorVariant, ProductAdmin } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { GlassModal } from "@/shared/ui/GlassModal";
import { useToast } from "@/shared/ui/Toast";
import { DEFAULT_SNEAKER_IMAGE, resolveAssetUrl } from "@/shared/utils/format";
import { useAdmin } from "@/features/admin/AdminContext";

const EU_SIZE_CHOICES = [35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45];

interface ProductFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ProductAdmin | null;
  onSaved: () => Promise<void>;
}

function ProductFormBody({
  onOpenChange,
  product,
  onSaved,
}: Omit<ProductFormModalProps, "open">) {
  const { meta, storeSettings, adminFetch } = useAdmin();
  const { t } = useI18n();
  const { showToast } = useToast();

  const isEdit = Boolean(product);
  const [name, setName] = useState(product?.name ?? "");
  const [shortName, setShortName] = useState(product?.shortName ?? "");
  const [brandSlug, setBrandSlug] = useState(
    product?.brand || meta.brands[0]?.slug || "nike"
  );
  const [stockQty, setStockQty] = useState(product?.stockQty ?? 20);
  const [price, setPrice] = useState(
    product ? String(product.originalPrice ?? product.price) : ""
  );
  const [discountPercent, setDiscountPercent] = useState(product?.discountPercent ?? 0);
  const [primaryImage, setPrimaryImage] = useState(
    product?.primaryImage || DEFAULT_SNEAKER_IMAGE
  );
  const [selectedCats, setSelectedCats] = useState<string[]>(
    product?.categories.length ? product.categories : ["lifestyle"]
  );
  const [selectedSizes, setSelectedSizes] = useState<number[]>(
    product?.sizes.length ? product.sizes : [38, 39, 40, 41, 42, 43]
  );
  const [colors, setColors] = useState<ColorVariant[]>(
    product?.colors.length
      ? product.colors
      : [{ name: "Default", hex: "#18181b", image: product?.primaryImage || DEFAULT_SNEAKER_IMAGE }]
  );
  const [descUz, setDescUz] = useState(product?.description.uz ?? "");
  const [descEn, setDescEn] = useState(product?.description.en ?? "");
  const [isTrending, setIsTrending] = useState(product?.trending ?? false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setUploading(true);
    try {
      const res = await adminFetch<{ url: string }>("/api/admin/uploads/image", {
        method: "POST",
        body: fd,
      });
      setPrimaryImage(res.url);
      setColors((prev) =>
        prev.map((c, idx) =>
          idx === 0 && (!c.image || c.image === DEFAULT_SNEAKER_IMAGE)
            ? { ...c, image: res.url }
            : c
        )
      );
      showToast("Rasm yuklandi", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload error", "error");
    } finally {
      setUploading(false);
    }
  };

  const toggleCategory = (slug: string) => {
    setSelectedCats((prev) =>
      prev.includes(slug) ? prev.filter((c) => c !== slug) : [...prev, slug]
    );
  };

  const toggleSize = (sz: number) => {
    setSelectedSizes((prev) =>
      prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        short_name: shortName.trim() || null,
        brand_slug: brandSlug,
        price: Number(price),
        discount_percent: Number(discountPercent || 0),
        stock_qty: Number(stockQty || 0),
        primary_image: primaryImage.trim(),
        description_uz: descUz.trim(),
        description_en: descEn.trim(),
        category_slugs: selectedCats.length ? selectedCats : ["lifestyle"],
        sizes: selectedSizes.length ? selectedSizes : [39, 40, 41, 42],
        colors: colors.map((c) => ({
          name: c.name.trim() || "Default",
          hex: c.hex || "#18181b",
          image: c.image.trim() || primaryImage.trim(),
        })),
        is_trending: isTrending,
      };

      if (isEdit && product) {
        await adminFetch(`/api/admin/products/${product.id}`, {
          method: "PATCH",
          body: payload,
        });
      } else {
        await adminFetch("/api/admin/products", {
          method: "POST",
          body: payload,
        });
      }
      onOpenChange(false);
      showToast(t("adminSaved"), "success");
      await onSaved();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="flex items-center gap-3 rounded-[14px] border border-dashed border-[var(--border-strong)] bg-[var(--secondary-bg)] p-3">
          <img
            src={resolveAssetUrl(primaryImage)}
            alt="Preview"
            className="h-16 w-16 shrink-0 rounded-[12px] bg-[var(--bg-color)] object-cover"
          />
          <div className="min-w-0 flex-1">
            <label htmlFor="pf-file" className="mb-1 block text-[12px] font-bold">
              Rasm yuklash (JPG/PNG/WEBP) {uploading ? "..." : ""}
            </label>
            <input
              id="pf-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileUpload}
              className="w-full text-[12.5px]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pf-image" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
            Yoki rasm URL manzili *
          </label>
          <input
            id="pf-image"
            type="text"
            required
            value={primaryImage}
            onChange={(e) => setPrimaryImage(e.target.value)}
            className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-name" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Mahsulot nomi *
            </label>
            <input
              id="pf-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nike Air Jordan 1"
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>
          <div>
            <label htmlFor="pf-short" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Qisqa nom
            </label>
            <input
              id="pf-short"
              type="text"
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              placeholder="Air Jordan 1"
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-brand" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Brend *
            </label>
            <select
              id="pf-brand"
              value={brandSlug}
              onChange={(e) => setBrandSlug(e.target.value)}
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            >
              {meta.brands.map((b) => (
                <option key={b.slug} value={b.slug}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pf-stock" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Ombordagi soni
            </label>
            <input
              id="pf-stock"
              type="number"
              min={0}
              value={stockQty}
              onChange={(e) => setStockQty(Number(e.target.value))}
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-price" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Asl narx ({storeSettings.currency_symbol}) *
            </label>
            <input
              id="pf-price"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="129.00"
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>
          <div>
            <label htmlFor="pf-discount" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Skidka (%)
            </label>
            <input
              id="pf-discount"
              type="number"
              min={0}
              max={95}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(Number(e.target.value))}
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-[12px] font-bold text-[var(--hint-color)]">Kategoriyalar</div>
          <div className="flex flex-wrap gap-1.5">
            {meta.categories.map((c) => {
              const active = selectedCats.includes(c.slug);
              return (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => toggleCategory(c.slug)}
                  className={`min-h-9 rounded-full border px-3 text-[12px] font-bold ${
                    active
                      ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                      : "border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--text-color)]"
                  }`}
                >
                  {c.title.uz || c.title.en}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-[12px] font-bold text-[var(--hint-color)]">O'lchamlar (EU)</div>
          <div className="flex flex-wrap gap-1.5">
            {EU_SIZE_CHOICES.map((sz) => {
              const active = selectedSizes.includes(sz);
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => toggleSize(sz)}
                  className={`min-h-9 min-w-10 rounded-full border px-2.5 text-[12px] font-bold tabular-nums ${
                    active
                      ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                      : "border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--text-color)]"
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[12px] font-bold text-[var(--hint-color)]">Rang variantlari</span>
            <button
              type="button"
              onClick={() =>
                setColors((prev) => [
                  ...prev,
                  { name: "Yangi rang", hex: "#334155", image: primaryImage },
                ])
              }
              className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-2.5 text-[11.5px] font-bold"
            >
              <Plus className="h-3.5 w-3.5" />
              Rang qo'shish
            </button>
          </div>

          <div className="space-y-2">
            {colors.map((c, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_44px_1.2fr_38px] items-center gap-1.5">
                <input
                  type="text"
                  value={c.name}
                  onChange={(e) =>
                    setColors((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                    )
                  }
                  placeholder="Rang nomi"
                  className="min-h-9 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-2.5 text-[12.5px]"
                />
                <input
                  type="color"
                  value={c.hex}
                  onChange={(e) =>
                    setColors((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, hex: e.target.value } : row))
                    )
                  }
                  aria-label="Color hex"
                  className="h-9 w-11 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-color)] p-0.5"
                />
                <input
                  type="text"
                  value={c.image}
                  onChange={(e) =>
                    setColors((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, image: e.target.value } : row))
                    )
                  }
                  placeholder="Rasm URL"
                  className="min-h-9 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-2.5 text-[12.5px]"
                />
                <button
                  type="button"
                  disabled={colors.length <= 1}
                  onClick={() => setColors((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove color"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] bg-red-500/10 text-[var(--danger-color)] disabled:opacity-40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="pf-desc-uz" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
            Tavsif (O'zbek tilida) *
          </label>
          <textarea
            id="pf-desc-uz"
            required
            rows={2}
            value={descUz}
            onChange={(e) => setDescUz(e.target.value)}
            className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 py-2 text-[13.5px]"
          />
        </div>

        <div>
          <label htmlFor="pf-desc-en" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
            Description (English, ixtiyoriy)
          </label>
          <textarea
            id="pf-desc-en"
            rows={2}
            value={descEn}
            onChange={(e) => setDescEn(e.target.value)}
            className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 py-2 text-[13.5px]"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-bold">
          <input
            type="checkbox"
            checked={isTrending}
            onChange={(e) => setIsTrending(e.target.checked)}
            className="h-4 w-4"
          />
          <span>Bosh sahifada «Ommabop modellar» qatorida ko'rsatish</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="min-h-11 w-full rounded-[12px] bg-[var(--btn-color)] text-[14px] font-bold text-[var(--btn-text-color)] disabled:opacity-60"
        >
          {saving ? "..." : isEdit ? "O'zgarishlarni saqlash" : "Mahsulotni qo'shish"}
        </button>
      </form>
  );
}

export function ProductFormModal({
  open,
  onOpenChange,
  product,
  onSaved,
}: ProductFormModalProps) {
  return (
    <GlassModal
      open={open}
      onOpenChange={onOpenChange}
      title={product ? "Mahsulotni tahrirlash" : "Yangi mahsulot qo'shish"}
      variant="dialog"
    >
      {open ? (
        <ProductFormBody
          key={product?.id ?? "new"}
          onOpenChange={onOpenChange}
          product={product}
          onSaved={onSaved}
        />
      ) : null}
    </GlassModal>
  );
}
