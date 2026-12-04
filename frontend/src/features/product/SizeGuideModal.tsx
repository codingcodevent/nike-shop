import { useI18n } from "@/shared/i18n/useI18n";
import { GlassModal } from "@/shared/ui/GlassModal";

interface SizeGuideModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SIZE_ROWS = [
  { eu: 36, us: "4.5", uk: "4", cm: "22.5" },
  { eu: 37, us: "5.5", uk: "5", cm: "23.5" },
  { eu: 38, us: "6", uk: "5.5", cm: "24.0" },
  { eu: 39, us: "6.5", uk: "6", cm: "24.5" },
  { eu: 40, us: "7", uk: "6.5", cm: "25.0" },
  { eu: 41, us: "8", uk: "7", cm: "26.0" },
  { eu: 42, us: "8.5", uk: "7.5", cm: "26.5" },
  { eu: 43, us: "9.5", uk: "8.5", cm: "27.5" },
];

export function SizeGuideModal({ open, onOpenChange }: SizeGuideModalProps) {
  const { t } = useI18n();

  return (
    <GlassModal open={open} onOpenChange={onOpenChange} title={t("sizeGuide")} variant="sheet">
      <div className="overflow-hidden rounded-[18px] border border-[var(--border-subtle)] bg-[var(--secondary-bg)]">
        <table className="w-full border-collapse text-center text-[13px] tabular-nums">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[11.5px] font-bold uppercase text-[var(--hint-color)]">
              <th className="py-2.5">EU</th>
              <th className="py-2.5">US (M)</th>
              <th className="py-2.5">UK</th>
              <th className="py-2.5">CM</th>
            </tr>
          </thead>
          <tbody>
            {SIZE_ROWS.map((row, idx) => (
              <tr
                key={row.eu}
                className={
                  idx < SIZE_ROWS.length - 1 ? "border-b border-[var(--border-subtle)]" : ""
                }
              >
                <td className="py-2.5 font-bold text-[var(--text-color)]">{row.eu}</td>
                <td className="py-2.5 text-[var(--text-color)]">{row.us}</td>
                <td className="py-2.5 text-[var(--text-color)]">{row.uk}</td>
                <td className="py-2.5 text-[var(--text-color)]">{row.cm}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassModal>
  );
}
