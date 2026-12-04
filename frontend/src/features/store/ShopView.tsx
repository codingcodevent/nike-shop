import { SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useI18n } from "@/shared/i18n/useI18n";
import { haptic } from "@/shared/telegram/tgClient";
import { resolveAssetUrl } from "@/shared/utils/format";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ProductGridSkeleton } from "@/shared/ui/Skeleton";
import { FilterModal } from "@/features/store/FilterModal";
import { ProductCard } from "@/features/store/ProductCard";
import { sortProductList, useStore } from "@/features/store/StoreContext";

export function ShopView() {
  const { category } = useParams<{ category?: string }>();
  const navigate = useNavigate();
  const { categories, products, isLoading, sortBy } = useStore();
  const { t, loc } = useI18n();
  const [filterOpen, setFilterOpen] = useState(false);

  const isCatalogMode = Boolean(category);
  const activeCat = category || "all";

  const catalogProducts = useMemo(() => {
    const matching = products.filter(
      (p) => activeCat === "all" || p.categories.includes(activeCat)
    );
    return sortProductList(matching, sortBy);
  }, [products, activeCat, sortBy]);

  if (!isCatalogMode) {
    return (
      <div className="grid grid-cols-2 gap-3 pt-1 md:grid-cols-3 lg:grid-cols-4 md:gap-4">
        {categories.map((cat) => (
          <Link
            key={cat.slug}
            to={`/shop/${cat.slug}`}
            onClick={() => haptic("light")}
            className="group flex flex-col rounded-[20px] bg-[var(--secondary-bg)] p-2.5 text-left transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div className="mb-2.5 aspect-[1.35] w-full overflow-hidden rounded-[14px] bg-[var(--media-bg)]">
              <img
                src={resolveAssetUrl(cat.image)}
                alt={loc(cat.title)}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
            <h4 className="mb-0.5 text-[14px] font-bold text-[var(--text-color)]">
              {loc(cat.title)}
            </h4>
            <p className="m-0 text-[12px] text-[var(--hint-color)]">{loc(cat.subtitle)}</p>
          </Link>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="no-scrollbar flex flex-1 items-center gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => {
            const active = activeCat === cat.slug;
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => {
                  haptic("light");
                  navigate(`/shop/${cat.slug}`);
                }}
                className={`min-h-10 shrink-0 rounded-full px-4 text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--btn-color)] text-[var(--btn-text-color)]"
                    : "bg-[var(--secondary-bg)] text-[var(--hint-color)] hover:text-[var(--text-color)]"
                }`}
              >
                {loc(cat.title)}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            haptic("light");
            setFilterOpen(true);
          }}
          aria-label={t("sortTitle")}
          className="glass-control relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[var(--text-color)]"
        >
          <SlidersHorizontal className="h-4.5 w-4.5" aria-hidden="true" />
          {sortBy !== "featured" ? (
            <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[var(--primary-blue)]" />
          ) : null}
        </button>
      </div>

      {isLoading ? (
        <ProductGridSkeleton count={6} />
      ) : catalogProducts.length === 0 ? (
        <EmptyState
          icon={<SlidersHorizontal className="h-6 w-6" aria-hidden="true" />}
          title={t("noResultsTitle")}
          description={t("noResultsDesc")}
          actionLabel={t("seeAll")}
          onAction={() => navigate("/shop/all")}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-4">
          {catalogProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      <FilterModal open={filterOpen} onOpenChange={setFilterOpen} />
    </div>
  );
}
