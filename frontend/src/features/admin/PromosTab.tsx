import { Gift, Pause, Play, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { PromoCode, PromoRecipient } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { GlassModal } from "@/shared/ui/GlassModal";
import { AdminSkeleton } from "@/shared/ui/Skeleton";
import { useToast } from "@/shared/ui/Toast";
import { formatMoney } from "@/shared/utils/format";
import { useAdmin } from "@/features/admin/AdminContext";

export function PromosTab() {
  const { storeSettings, adminFetch } = useAdmin();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [promos, setPromos] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [sendTarget, setSendTarget] = useState<PromoCode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PromoCode | null>(null);
  const [recipients, setRecipients] = useState<PromoRecipient[]>([]);

  // Create form state
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">("percent");
  const [discountValue, setDiscountValue] = useState("");
  const [minOrder, setMinOrder] = useState("0");
  const [maxUses, setMaxUses] = useState("");
  const [perUserLimit, setPerUserLimit] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  // Send modal state
  const [recipientTgId, setRecipientTgId] = useState("");
  const [customMsg, setCustomMsg] = useState("");
  const [sending, setSending] = useState(false);

  const loadPromos = useCallback(async () => {
    setLoading(true);
    try {
      const list = await adminFetch<PromoCode[]>("/api/admin/promos");
      setPromos(list);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to load promos", "error");
    } finally {
      setLoading(false);
    }
  }, [adminFetch, showToast]);

  useEffect(() => {
    let cancelled = false;
    adminFetch<PromoCode[]>("/api/admin/promos")
      .then((list) => {
        if (!cancelled) setPromos(list);
      })
      .catch((err) => {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : "Failed to load promos", "error");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminFetch, showToast]);

  const handleCreatePromo = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await adminFetch("/api/admin/promos", {
        method: "POST",
        body: {
          code: code.trim().toUpperCase(),
          discount_type: discountType,
          discount_value: Number(discountValue),
          min_order_amount: Number(minOrder || 0),
          max_uses: maxUses.trim() ? Number(maxUses) : null,
          per_user_limit: Number(perUserLimit || 1),
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
          note: note.trim() || null,
        },
      });
      setAddOpen(false);
      setCode("");
      setDiscountValue("");
      setMinOrder("0");
      setMaxUses("");
      setPerUserLimit("1");
      setExpiresAt("");
      setNote("");
      showToast("Promo kod yaratildi", "success");
      await loadPromos();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Create failed", "error");
    } finally {
      setSaving(false);
    }
  };

  const openSendModal = async (promo: PromoCode) => {
    setSendTarget(promo);
    setRecipientTgId("");
    setCustomMsg("");
    try {
      const list = await adminFetch<PromoRecipient[]>("/api/admin/promos/recipients");
      setRecipients(list);
    } catch {
      setRecipients([]);
    }
  };

  const handleSendPromo = async (e: FormEvent) => {
    e.preventDefault();
    if (!sendTarget || !recipientTgId.trim() || sending) return;
    setSending(true);
    try {
      await adminFetch(`/api/admin/promos/${sendTarget.id}/send`, {
        method: "POST",
        body: {
          telegram_id: Number(recipientTgId),
          custom_message: customMsg.trim() || null,
        },
      });
      setSendTarget(null);
      showToast("Promo kod Telegramga yuborildi!", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Send failed", "error");
    } finally {
      setSending(false);
    }
  };

  const toggleActive = async (pr: PromoCode) => {
    try {
      await adminFetch(`/api/admin/promos/${pr.id}`, {
        method: "PATCH",
        body: { is_active: !pr.is_active },
      });
      await loadPromos();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed", "error");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/api/admin/promos/${deleteTarget.id}`, { method: "DELETE" });
      setDeleteTarget(null);
      await loadPromos();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Delete failed", "error");
    }
  };

  if (loading && promos.length === 0) return <AdminSkeleton />;

  return (
    <div className="space-y-4">
      <div className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-[15.5px] font-extrabold">Promo kodlar boshqaruvi</h3>
            <p className="m-0 text-[12.5px] text-[var(--hint-color)]">
              Kod yarating va Bot API orqali mijozlarga yuboring
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-[var(--btn-color)] px-4 text-[13px] font-bold text-[var(--btn-text-color)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t("adminAddPromo")}</span>
          </button>
        </div>

        {promos.length === 0 ? (
          <p className="text-[13px] text-[var(--hint-color)]">{t("adminNoData")}</p>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {promos.map((pr) => (
              <article
                key={pr.id}
                className="flex flex-col gap-3 rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-color)] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[16px] font-extrabold tracking-wider">{pr.code}</strong>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      pr.is_active
                        ? "bg-emerald-500/12 text-[var(--success-color)]"
                        : "bg-[var(--secondary-bg)] text-[var(--hint-color)]"
                    }`}
                  >
                    {pr.is_active ? "Faol" : "O'chirilgan"}
                  </span>
                </div>

                <div className="text-[14px] font-bold tabular-nums">
                  Chegirma:{" "}
                  {pr.discount_type === "percent"
                    ? `${pr.discount_value}%`
                    : formatMoney(pr.discount_value, storeSettings)}
                </div>

                <div className="text-[12px] leading-relaxed text-[var(--hint-color)] tabular-nums">
                  Ishlatildi: <strong className="text-[var(--text-color)]">{pr.used_count}</strong>
                  {pr.max_uses ? ` / ${pr.max_uses}` : " / ∞"} • Min summa:{" "}
                  {formatMoney(pr.min_order_amount, storeSettings)}
                  {pr.expires_at ? (
                    <span className="block">Muddat: {pr.expires_at.slice(0, 10)}</span>
                  ) : null}
                </div>

                <div className="mt-auto flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void openSendModal(pr)}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-[var(--btn-color)] px-3 text-[12px] font-bold text-[var(--btn-text-color)]"
                  >
                    <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t("adminSendPromo")}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleActive(pr)}
                    className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-3 text-[12px] font-bold"
                  >
                    {pr.is_active ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>To'xtatish</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Yoqish</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(pr)}
                    aria-label={`Delete ${pr.code}`}
                    className="inline-flex min-h-10 w-10 items-center justify-center rounded-[12px] border border-red-500/30 bg-red-500/10 text-[var(--danger-color)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Create Promo Modal */}
      <GlassModal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Yangi promo kod yaratish"
        variant="dialog"
      >
        <form onSubmit={handleCreatePromo} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pr-code" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                Promo kod *
              </label>
              <input
                id="pr-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="SALE20"
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px] uppercase"
              />
            </div>
            <div>
              <label htmlFor="pr-type" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                Chegirma turi
              </label>
              <select
                id="pr-type"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as "percent" | "fixed")}
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
              >
                <option value="percent">Foiz (%)</option>
                <option value="fixed">Qat'iy summa ({storeSettings.currency_symbol})</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pr-val" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                Qiymati *
              </label>
              <input
                id="pr-val"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                placeholder="15"
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
              />
            </div>
            <div>
              <label htmlFor="pr-min" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                Minimal buyurtma
              </label>
              <input
                id="pr-min"
                type="number"
                step="0.01"
                min={0}
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="pr-max" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                Umumiy limit (bo'sh = cheksiz)
              </label>
              <input
                id="pr-max"
                type="number"
                min={1}
                value={maxUses}
                onChange={(e) => setMaxUses(e.target.value)}
                placeholder="100"
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
              />
            </div>
            <div>
              <label htmlFor="pr-per-user" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
                1 mijoz uchun limit
              </label>
              <input
                id="pr-per-user"
                type="number"
                min={1}
                value={perUserLimit}
                onChange={(e) => setPerUserLimit(e.target.value)}
                className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pr-exp" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Amal qilish muddati (ixtiyoriy)
            </label>
            <input
              id="pr-exp"
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>

          <div>
            <label htmlFor="pr-note" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Izoh
            </label>
            <input
              id="pr-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Bahorgi aksiya"
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-11 w-full rounded-[12px] bg-[var(--btn-color)] text-[14px] font-bold text-[var(--btn-text-color)] disabled:opacity-60"
          >
            Promo kodni saqlash
          </button>
        </form>
      </GlassModal>

      {/* Send Promo Modal */}
      <GlassModal
        open={Boolean(sendTarget)}
        onOpenChange={(open) => {
          if (!open) setSendTarget(null);
        }}
        title={sendTarget ? `Promo kod yuborish: ${sendTarget.code}` : ""}
        variant="dialog"
      >
        <form onSubmit={handleSendPromo} className="space-y-3.5">
          <div>
            <label htmlFor="sp-select" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Ro'yxatdan o'tgan mijozni tanlang
            </label>
            <select
              id="sp-select"
              value={recipientTgId}
              onChange={(e) => setRecipientTgId(e.target.value)}
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            >
              <option value="">-- Mijozni tanlash yoki pastga ID yozish --</option>
              {recipients.map((u) => (
                <option key={u.telegram_id} value={u.telegram_id}>
                  {u.full_name} {u.username ? `(@${u.username})` : ""} — {u.telegram_id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="sp-tg-id" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Telegram ID *
            </label>
            <input
              id="sp-tg-id"
              type="number"
              required
              value={recipientTgId}
              onChange={(e) => setRecipientTgId(e.target.value)}
              placeholder="Masalan: 123456789"
              className="min-h-10 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 text-[13.5px]"
            />
          </div>

          <div>
            <label htmlFor="sp-msg" className="mb-1 block text-[12px] font-bold text-[var(--hint-color)]">
              Qo'shimcha xabar (ixtiyoriy)
            </label>
            <textarea
              id="sp-msg"
              rows={2}
              value={customMsg}
              onChange={(e) => setCustomMsg(e.target.value)}
              placeholder="Maxsus sovg'amizdan foydalaning!"
              className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-3 py-2 text-[13.5px]"
            />
          </div>

          <button
            type="submit"
            disabled={sending}
            className="min-h-11 w-full rounded-[12px] bg-[var(--btn-color)] text-[14px] font-bold text-[var(--btn-text-color)] disabled:opacity-60"
          >
            {sending ? "..." : "Bot orqali yuborish"}
          </button>
        </form>
      </GlassModal>

      {/* Delete Confirm Modal */}
      <GlassModal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Promo kodni o'chirish"
        variant="dialog"
      >
        <p className="mb-5 text-[13.5px] text-[var(--hint-color)]">
          <strong>{deleteTarget?.code}</strong> promo kodi o'chirilsinmi (agar ishlatilgan bo'lsa,
          faolsizlantiriladi)?
        </p>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setDeleteTarget(null)}
            className="min-h-11 flex-1 rounded-[12px] border border-[var(--border-strong)] bg-[var(--secondary-bg)] text-[13.5px] font-bold"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            onClick={() => void confirmDelete()}
            className="min-h-11 flex-1 rounded-[12px] bg-[var(--danger-color)] text-[13.5px] font-bold text-white"
          >
            O'chirish
          </button>
        </div>
      </GlassModal>
    </div>
  );
}
