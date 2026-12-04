import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useI18n } from "@/shared/i18n/useI18n";

interface GlassModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  variant?: "sheet" | "dialog";
  children: ReactNode;
}

export function GlassModal({
  open,
  onOpenChange,
  title,
  description,
  variant = "sheet",
  children,
}: GlassModalProps) {
  const { t } = useI18n();

  const isSheet = variant === "sheet";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-60 bg-black/45 backdrop-blur-xs transition-opacity" />
        <Dialog.Content
          aria-describedby={description ? undefined : undefined}
          className={
            isSheet
              ? "glass-sheet fixed inset-x-0 bottom-0 z-70 mx-auto max-h-[88dvh] w-full max-w-[460px] overflow-y-auto rounded-t-[26px] p-5 pb-[calc(22px+var(--safe-bottom))] focus:outline-none md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:max-w-[480px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[26px] md:pb-6"
              : "glass-sheet fixed top-1/2 left-1/2 z-70 max-h-[90dvh] w-[calc(100%-24px)] max-w-[640px] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[24px] p-5 md:p-6 focus:outline-none"
          }
        >
          {isSheet ? (
            <div
              className="mx-auto mb-3.5 h-1 w-9 rounded-full bg-[var(--border-strong)] md:hidden"
              aria-hidden="true"
            />
          ) : null}

          <div className="mb-4 flex items-center justify-between gap-3">
            <Dialog.Title className="m-0 text-[17px] font-extrabold tracking-tight text-[var(--text-color)]">
              {title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label={t("close")}
                className="glass-control inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-color)] transition-transform active:scale-90"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          {description ? (
            <Dialog.Description className="mb-4 text-[13px] text-[var(--hint-color)]">
              {description}
            </Dialog.Description>
          ) : (
            <Dialog.Description className="sr-only">{title}</Dialog.Description>
          )}

          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
