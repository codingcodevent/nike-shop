import type { ReactNode } from "react";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[24px] bg-[var(--secondary-bg)] px-6 py-12 text-center">
      <div className="mb-3.5 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[var(--bg-color)] text-[var(--text-color)] shadow-sm">
        {icon}
      </div>
      <h3 className="mb-1.5 text-[16px] font-bold text-[var(--text-color)]">{title}</h3>
      <p className="mb-5 max-w-[280px] text-[13px] leading-relaxed text-[var(--hint-color)]">
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--btn-color)] px-6 text-[14px] font-bold text-[var(--btn-text-color)] shadow-md transition-transform active:scale-97"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
