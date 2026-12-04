import { Bell } from "lucide-react";
import { useI18n } from "@/shared/i18n/useI18n";
import { GlassModal } from "@/shared/ui/GlassModal";

interface NotificationsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NotificationsModal({ open, onOpenChange }: NotificationsModalProps) {
  const { t } = useI18n();

  const items = [
    { title: t("notif1Title"), sub: t("notif1Sub") },
    { title: t("notif2Title"), sub: t("notif2Sub") },
  ];

  return (
    <GlassModal
      open={open}
      onOpenChange={onOpenChange}
      title={t("notificationsTitle")}
      variant="sheet"
    >
      <div className="overflow-hidden rounded-[20px] bg-[var(--secondary-bg)]">
        {items.map((item, idx) => (
          <div
            key={item.title}
            className={`flex items-start gap-3 px-4 py-3.5 ${
              idx < items.length - 1 ? "border-b border-[var(--border-subtle)]" : ""
            }`}
          >
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-color)] text-[var(--text-color)]">
              <Bell className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-[14px] font-bold text-[var(--text-color)]">{item.title}</div>
              <div className="mt-0.5 text-[12.5px] leading-snug text-[var(--hint-color)]">
                {item.sub}
              </div>
            </div>
          </div>
        ))}
      </div>
    </GlassModal>
  );
}
