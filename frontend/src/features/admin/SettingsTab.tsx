import { X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { StoreSettings } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { AdminSkeleton } from "@/shared/ui/Skeleton";
import { useToast } from "@/shared/ui/Toast";
import { useAdmin } from "@/features/admin/AdminContext";

export function SettingsTab() {
  const { meta, storeSettings, setStoreSettings, refreshMeta, adminFetch } = useAdmin();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<StoreSettings>(storeSettings);
  const [newBrand, setNewBrand] = useState("");
  const [newCat, setNewCat] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const s = await adminFetch<StoreSettings>("/api/admin/settings");
        if (!cancelled) {
          setStoreSettings(s);
          setForm(s);
        }
        await refreshMeta();
      } catch (err) {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : "Failed to load settings", "error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [adminFetch, setStoreSettings, refreshMeta, showToast]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const updated = await adminFetch<StoreSettings>("/api/admin/settings", {
        method: "PATCH",
        body: {
          store_name: form.store_name.trim(),
          currency: form.currency,
          delivery_fee: Number(form.delivery_fee || 0),
          free_delivery_threshold: Number(form.free_delivery_threshold || 0),
          contact_phone: form.contact_phone.trim(),
          instagram_handle: form.instagram_handle.trim(),
          store_address: form.store_address.trim(),
        },
      });
      setStoreSettings(updated);
      setForm(updated);
      showToast(t("adminSaved"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleAddBrand = async (e: FormEvent) => {
    e.preventDefault();
    if (!newBrand.trim()) return;
    try {
      await adminFetch("/api/admin/brands", {
        method: "POST",
        body: { name: newBrand.trim() },
      });
      setNewBrand("");
      await refreshMeta();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Brand create failed", "error");
    }
  };

  const handleDeleteBrand = async (id: number) => {
    try {
      await adminFetch(`/api/admin/brands/${id}`, { method: "DELETE" });
      await refreshMeta();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Brand delete failed", "error");
    }
  };

  const handleAddCat = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCat.trim()) return;
    try {
      await adminFetch("/api/admin/categories", {
        method: "POST",
        body: { title_uz: newCat.trim() },
      });
      setNewCat("");
      await refreshMeta();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Category create failed", "error");
    }
  };

  const handleDeleteCat = async (id: number) => {
    try {
      await adminFetch(`/api/admin/categories/${id}`, { method: "DELETE" });
      await refreshMeta();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Category delete failed", "error");
    }
  };

  if (loading) return <AdminSkeleton />;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Store Settings Form */}
      <section className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-5 shadow-xs">
        <h3 className="mb-4 text-[16px] font-extrabold">Do'kon sozlamalari</h3>
        <form onSubmit={handleSaveSettings} className="space-y-3.5">
          <div>
            <label htmlFor="st-name" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Do'kon nomi
            </label>
            <input
              id="st-name"
              type="text"
              value={form.store_name}
              onChange={(e) => setForm({ ...form, store_name: e.target.value })}
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="st-currency" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                Valyuta
              </label>
              <select
                id="st-currency"
                value={form.currency}
                onChange={(e) =>
                  setForm({ ...form, currency: e.target.value as StoreSettings["currency"] })
                }
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
              >
                <option value="EUR">EUR (€)</option>
                <option value="USD">USD ($)</option>
                <option value="UZS">UZS (so'm)</option>
              </select>
            </div>
            <div>
              <label htmlFor="st-deliv" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                Yetkazib berish narxi
              </label>
              <input
                id="st-deliv"
                type="number"
                step="0.01"
                min={0}
                value={form.delivery_fee}
                onChange={(e) => setForm({ ...form, delivery_fee: Number(e.target.value) })}
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="st-free" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Bepul yetkazish chegarasi (0 = doim bepul)
            </label>
            <input
              id="st-free"
              type="number"
              step="0.01"
              min={0}
              value={form.free_delivery_threshold}
              onChange={(e) =>
                setForm({ ...form, free_delivery_threshold: Number(e.target.value) })
              }
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="st-phone" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                Telefon
              </label>
              <input
                id="st-phone"
                type="text"
                value={form.contact_phone}
                onChange={(e) => setForm({ ...form, contact_phone: e.target.value })}
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
              />
            </div>
            <div>
              <label htmlFor="st-insta" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                Instagram
              </label>
              <input
                id="st-insta"
                type="text"
                value={form.instagram_handle}
                onChange={(e) => setForm({ ...form, instagram_handle: e.target.value })}
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="st-addr" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Manzil
            </label>
            <input
              id="st-addr"
              type="text"
              value={form.store_address}
              onChange={(e) => setForm({ ...form, store_address: e.target.value })}
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-11 w-full rounded-[12px] bg-[var(--btn-color)] text-[14px] font-bold text-[var(--btn-text-color)] disabled:opacity-60"
          >
            Sozlamalarni saqlash
          </button>
        </form>
      </section>

      {/* Brands & Categories */}
      <section className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-5 shadow-xs">
        <h3 className="mb-4 text-[16px] font-extrabold">Brendlar va Kategoriyalar</h3>

        <form onSubmit={handleAddBrand} className="mb-3 flex gap-2">
          <input
            type="text"
            required
            value={newBrand}
            onChange={(e) => setNewBrand(e.target.value)}
            placeholder="Yangi brend (masalan: Puma)"
            className="min-h-10 min-w-0 flex-1 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
          />
          <button
            type="submit"
            className="min-h-10 rounded-[12px] bg-[var(--btn-color)] px-4 text-[13px] font-bold text-[var(--btn-text-color)]"
          >
            + Brend
          </button>
        </form>

        <div className="mb-6 flex flex-wrap gap-2">
          {meta.brands.map((b) => (
            <span
              key={b.id}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-3 text-[12.5px] font-bold"
            >
              <span>{b.name}</span>
              <button
                type="button"
                onClick={() => void handleDeleteBrand(b.id)}
                aria-label={`Delete brand ${b.name}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--danger-color)] hover:bg-red-500/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>

        <form onSubmit={handleAddCat} className="mb-3 flex gap-2">
          <input
            type="text"
            required
            value={newCat}
            onChange={(e) => setNewCat(e.target.value)}
            placeholder="Yangi kategoriya (masalan: Basketbol)"
            className="min-h-10 min-w-0 flex-1 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
          />
          <button
            type="submit"
            className="min-h-10 rounded-[12px] bg-[var(--btn-color)] px-4 text-[13px] font-bold text-[var(--btn-text-color)]"
          >
            + Kategoriya
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {meta.categories.map((c) => (
            <span
              key={c.id}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-3 text-[12.5px] font-bold"
            >
              <span>{c.title.uz || c.title.en}</span>
              <button
                type="button"
                onClick={() => void handleDeleteCat(c.id)}
                aria-label={`Delete category ${c.title.uz}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[var(--danger-color)] hover:bg-red-500/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
