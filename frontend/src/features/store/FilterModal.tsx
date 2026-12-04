import { Check } from "lucide-react";
import type { SortMode } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { haptic } from "@/shared/telegram/tgClient";
import { GlassModal } from "@/shared/ui/GlassModal";
import { useStore } from "@/features/store/StoreContext";

interface FilterModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FilterModal({ open, onOpenChange }: FilterModalProps) {
  const { sortBy, setSortBy } = useStore();
  const { t } = useI18n();

  const options: Array<{ id: SortMode; label: string }> = [
    { id: "featured", label: t("sortFeatured") },
    { id: "price-asc", label: t("sortPriceAsc") },
    { id: "price-desc", label: t("sortPriceDesc") },
    { id: "rating", label: t("sortRating") },
  ];

  return (
    <GlassModal open={open} onOpenChange={onOpenChange} title={t("sortTitle")} variant="sheet">
      <div className="overflow-hidden rounded-[20px] bg-[var(--secondary-bg)]">
        {options.map((opt, idx) => {
          const active = sortBy === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                haptic("light");
                setSortBy(opt.id);
                onOpenChange(false);
              }}
              className={`flex min-h-12 w-full items-center justify-between px-4 py-3 text-left text-[14px] font-semibold transition-colors hover:bg-[var(--border-subtle)] ${
                idx < options.length - 1 ? "border-b border-[var(--border-subtle)]" : ""
              }`}
            >
              <span>{opt.label}</span>
              {active ? <Check className="h-4 w-4 text-[var(--primary-blue)]" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </GlassModal>
  );
}
