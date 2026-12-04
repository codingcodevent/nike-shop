interface BrandLockupProps {
  variant?: "default" | "compact" | "light" | "badge";
  subtitle?: string;
}

export function BrandLockup({ variant = "default", subtitle }: BrandLockupProps) {
  if (variant === "badge") {
    return (
      <div className="inline-flex items-center gap-2.5 select-none">
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--btn-color)] font-serif text-[15px] font-bold text-[var(--btn-text-color)]">
          AT
        </span>
        <div className="leading-tight">
          <div className="text-[13.5px] font-extrabold tracking-[0.06em] text-[var(--text-color)]">
            ATLETE TREND
          </div>
          {subtitle ? (
            <div className="text-[11px] font-medium text-[var(--hint-color)]">{subtitle}</div>
          ) : null}
        </div>
      </div>
    );
  }

  const isCompact = variant === "compact";
  const isLight = variant === "light";

  return (
    <div
      className={`inline-flex flex-col items-center leading-none select-none ${
        isLight ? "text-[#171717]" : "text-[var(--text-color)]"
      }`}
    >
      <span
        className={`font-serif font-bold tracking-[-0.06em] leading-[0.92] ${
          isCompact ? "text-[22px]" : "text-[26px]"
        }`}
      >
        AT
      </span>
      <span
        className={`mt-0.5 font-bold uppercase opacity-85 ${
          isCompact
            ? "text-[6.5px] tracking-[0.16em]"
            : "text-[7.5px] tracking-[0.2em]"
        }`}
      >
        ATLETE TREND
      </span>
    </div>
  );
}
