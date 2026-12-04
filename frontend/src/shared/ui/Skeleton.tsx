export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-4" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-[20px] bg-[var(--secondary-bg)] p-2.5"
        >
          <div className="skeleton-shimmer mb-2.5 aspect-[1.05] w-full rounded-[14px]" />
          <div className="skeleton-shimmer mb-1.5 h-3.5 w-3/4 rounded-md" />
          <div className="skeleton-shimmer h-4 w-1/2 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function AdminSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="h-24 rounded-[18px] bg-[var(--surface-elevated)] p-4">
            <div className="skeleton-shimmer mb-3 h-3 w-20 rounded" />
            <div className="skeleton-shimmer h-6 w-24 rounded" />
          </div>
        ))}
      </div>
      <div className="skeleton-shimmer h-64 w-full rounded-[18px]" />
    </div>
  );
}
