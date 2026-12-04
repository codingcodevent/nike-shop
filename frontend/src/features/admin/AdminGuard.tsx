import { ShieldAlert, ShoppingBag } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/shared/i18n/useI18n";
import { BrandLockup } from "@/shared/ui/BrandLockup";
import { AdminProvider, useAdmin } from "@/features/admin/AdminContext";
import { AdminLayout } from "@/features/admin/AdminLayout";

function AdminGateContent() {
  const { authStatus, authError, deniedTelegramId, loginWithOtp } = useAdmin();
  const { t } = useI18n();
  const [otpCode, setOtpCode] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (authStatus === "authenticated") {
    return <AdminLayout />;
  }

  const handleOtpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!otpCode.trim() || submitting) return;
    setSubmitting(true);
    try {
      await loginWithOtp(otpCode);
    } catch {
      // Error surfaced via authError
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--outer-backdrop)] p-5">
      <div className="w-full max-w-[420px] rounded-[26px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-7 text-center shadow-2xl">
        <div className="mb-5 flex justify-center">
          <BrandLockup variant="badge" subtitle="Admin & Moderator" />
        </div>

        {authStatus === "checking" ? (
          <div className="py-4">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-3 border-[var(--border-strong)] border-t-[var(--btn-color)]" />
            <p className="m-0 text-[13.5px] text-[var(--hint-color)]">{t("adminCheckingAuth")}</p>
          </div>
        ) : authStatus === "denied" ? (
          <div className="space-y-4">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-500/12 text-[var(--danger-color)]">
              <ShieldAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="mb-1.5 text-[18px] font-extrabold">{t("adminAccessDeniedTitle")}</h2>
              <p className="m-0 text-[13.5px] leading-relaxed text-[var(--hint-color)]">
                {t("adminAccessDeniedDesc")}
                {deniedTelegramId ? (
                  <span className="mt-1 block font-mono text-[12px]">ID: {deniedTelegramId}</span>
                ) : null}
              </p>
            </div>
            <Link
              to="/"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-[var(--btn-color)] px-4 text-[13.5px] font-bold text-[var(--btn-text-color)]"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>{t("adminBackToStore")}</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <h2 className="mb-1.5 text-[18px] font-extrabold">{t("adminOtpTitle")}</h2>
              <p className="m-0 text-[13px] leading-relaxed text-[var(--hint-color)]">
                {t("adminOtpDesc")}
              </p>
            </div>

            {authError ? (
              <p className="rounded-[12px] bg-red-500/10 px-3 py-2 text-[12.5px] font-bold text-[var(--danger-color)]">
                {authError}
              </p>
            ) : null}

            <form onSubmit={handleOtpSubmit} className="space-y-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={10}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="123456"
                aria-label="6-digit OTP code"
                className="min-h-12 w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-color)] px-4 text-center text-[20px] font-extrabold tracking-[0.25em] text-[var(--text-color)] focus:border-[var(--text-color)] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="min-h-11 w-full rounded-[12px] bg-[var(--btn-color)] px-4 text-[14px] font-bold text-[var(--btn-text-color)] transition-transform active:scale-[0.98] disabled:opacity-60"
              >
                {t("adminOtpSubmit")}
              </button>
            </form>

            <Link
              to="/"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-[var(--border-strong)] bg-[var(--secondary-bg)] px-4 text-[13px] font-bold text-[var(--text-color)]"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span>{t("adminBackToStore")}</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminGuard() {
  return (
    <AdminProvider>
      <AdminGateContent />
    </AdminProvider>
  );
}
