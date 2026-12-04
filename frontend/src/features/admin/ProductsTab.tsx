import { Pencil, Percent, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { ProductAdmin } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { GlassModal } from "@/shared/ui/GlassModal";
import { AdminSkeleton } from "@/shared/ui/Skeleton";
import { useToast } from "@/shared/ui/Toast";
import { formatMoney, resolveAssetUrl } from "@/shared/utils/format";
import { useAdmin } from "@/features/admin/AdminContext";
import { DiscountModal } from "@/features/admin/DiscountModal";
import { ProductFormModal } from "@/features/admin/ProductFormModal";

type StatusFilter = "active" | "discounted" | "archived" | "all";

export function ProductsTab() {
  const { user, meta, storeSettings, adminFetch } = useAdmin();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [products, setProducts] = useState<ProductAdmin[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductAdmin | null>(null);
  const [discountProduct, setDiscountProduct] = useState<ProductAdmin | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<ProductAdmin | null>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(search), 250);
    return () => window.clearTimeout(id);
  }, [search]);

  const fetchProductsList = useCallback(async () => {
    const qs = new URLSearchParams();
    qs.set("status", statusFilter === "discounted" ? "active" : statusFilter);
    if (statusFilter === "discounted") qs.set("discounted_only", "true");
    if (debouncedSearch.trim()) qs.set("search", debouncedSearch.trim());
    if (brandFilter !== "all") qs.set("brand", brandFilter);
    return adminFetch<ProductAdmin[]>(`/api/admin/products?${qs.toString()}`);
  }, [adminFetch, statusFilter, debouncedSearch, brandFilter]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchProductsList();
      setProducts(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load products", "error");
    } finally {
      setLoading(false);
    }
  }, [fetchProductsList, showToast]);

  useEffect(() => {
    let cancelled = false;
    fetchProductsList()
      .then((list) => {
        if (!cancelled) setProducts(list);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : "Failed to load products", "error");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchProductsList, showToast]);

  const confirmArchive = async () => {
    if (!archiveTarget) return;
    try {
      await adminFetch(`/api/admin/products/${archiveTarget.id}`, { method: "DELETE" });
      showToast("Mahsulot arxivlandi", "success");
      setArchiveTarget(null);
      await loadProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Archive failed", "error");
    }
  };

  const handleRestore = async (id: number) => {
    try {
      await adminFetch(`/api/admin/products/${id}/restore`, { method: "POST" });
      showToast("Mahsulot tiklandi", "success");
      await loadProducts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Restore failed", "error");
    }
  };

  const isAdmin = user?.role === "admin";
  const statusTabs: Array<{ id: StatusFilter; label: string }> = [
    { id: "active", label: "Faol" },
    { id: "discounted", label: "Skidkadagilar" },
    { id: "archived", label: "Arxiv / O'chirilgan" },
    { id: "all", label: "Barchasi" },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          <label className="flex min-h-11 flex-1 min-w-[200px] items-center gap-2 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3">
            <Search className="h-4 w-4 text-[var(--hint-color)]" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tovar nomi yoki brend bo'yicha qidirish..."
              className="w-full bg-transparent text-[13.5px] focus:outline-none"
            />
          </label>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            aria-label="Filter by brand"
            className="min-h-11 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
          >
            <option value="all">Barcha brendlar</option>
            {meta.brands.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setFormOpen(true);
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-[var(--btn-color)] px-4 text-[13px] font-bold text-[var(--btn-text-color)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t("adminAddProduct")}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {statusTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-9 rounded-full border px-3 text-[12px] font-bold transition-colors ${
                statusFilter === tab.id
                  ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                  : "border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[var(--text-color)]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <AdminSkeleton />
      ) : products.length === 0 ? (
        <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-6 text-center text-[13.5px] text-[var(--hint-color)]">
          {t("adminNoData")}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <article
              key={p.id}
              className={`flex flex-col gap-3 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs ${
                p.isActive ? "" : "opacity-70"
              }`}
            >
              <div className="flex gap-3">
                <img
                  src={resolveAssetUrl(p.primaryImage)}
                  alt={p.name}
                  className="h-20 w-20 shrink-0 rounded-[14px] bg-[var(--media-bg)] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-bold uppercase text-[var(--hint-color)]">
                    {p.brand} {!p.isActive ? "• ARXIV" : ""}
                  </div>
                  <h3 className="m-0 mt-0.5 truncate text-[15px] font-extrabold">{p.name}</h3>
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-2 tabular-nums">
                    <span className="text-[15.5px] font-extrabold">
                      {formatMoney(p.price, storeSettings)}
                    </span>
                    {p.originalPrice ? (
                      <span className="text-[12px] text-[var(--hint-color)] line-through">
                        {formatMoney(p.originalPrice, storeSettings)}
                      </span>
                    ) : null}
                    {p.discountPercent > 0 ? (
                      <span className="rounded-full bg-red-500/12 px-2 py-0.5 text-[10.5px] font-bold text-[var(--danger-color)]">
                        -{p.discountPercent}%
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                <span className="rounded-full bg-[var(--secondary-bg)] px-2.5 py-1 text-[var(--hint-color)]">
                  Qoldiq: {p.stockQty}
                </span>
                {p.trending ? (
                  <span className="rounded-full bg-emerald-500/12 px-2.5 py-1 text-[var(--success-color)]">
                    Trend
                  </span>
                ) : null}
                {isAdmin ? (
                  <span className="rounded-full bg-[var(--secondary-bg)] px-2.5 py-1 text-[var(--hint-color)] tabular-nums">
                    {p.viewsCount} views • {p.unitsSold} sold
                  </span>
                ) : null}
              </div>

              <div className="mt-auto flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(p);
                    setFormOpen(true);
                  }}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-2.5 text-[12px] font-bold"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("adminEditProduct")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDiscountProduct(p)}
                  className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-2.5 text-[12px] font-bold"
                >
                  <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("adminDiscountBtn")}</span>
                </button>
                {p.isActive ? (
                  <button
                    type="button"
                    onClick={() => setArchiveTarget(p)}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-red-500/30 bg-red-500/10 px-2.5 text-[12px] font-bold text-[var(--danger-color)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("adminArchiveBtn")}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleRestore(p.id)}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-[var(--btn-color)] px-2.5 text-[12px] font-bold text-[var(--btn-text-color)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("adminRestoreBtn")}</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <ProductFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        product={editingProduct}
        onSaved={loadProducts}
      />

      <DiscountModal
        product={discountProduct}
        onOpenChange={(open) => {
          if (!open) setDiscountProduct(null);
        }}
        onSaved={loadProducts}
      />

      {/* Accessible Archive Confirmation Dialog */}
      <GlassModal
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title="Mahsulotni arxivlash"
        variant="dialog"
      >
        <p className="mb-5 text-[13.5px] text-[var(--hint-color)]">
          <strong>{archiveTarget?.name}</strong> do'kondan yashiriladi, lekin buyurtma statistikasi
          saqlanib qoladi.
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setArchiveTarget(null)}
            className="min-h-11 flex-1 rounded-[12px] border border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[13.5px] font-bold"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            onClick={() => void confirmArchive()}
            className="min-h-11 flex-1 rounded-[12px] bg-[var(--danger-color)] text-[13.5px] font-bold text-white"
          >
            {t("adminArchiveBtn")}
          </button>
        </div>
      </GlassModal>
    </div>
  );
}
