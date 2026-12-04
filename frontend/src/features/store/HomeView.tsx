import { ArrowRight, Search, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "@/shared/i18n/useI18n";
import { haptic } from "@/shared/telegram/tgClient";
import { BrandIcon } from "@/shared/ui/BrandIcon";
import { EmptyState } from "@/shared/ui/EmptyState";
import { ProductGridSkeleton } from "@/shared/ui/Skeleton";
import { FilterModal } from "@/features/store/FilterModal";
import { ProductCard } from "@/features/store/ProductCard";
import { sortProductList, useStore } from "@/features/store/StoreContext";

export function HomeView() {
  const {
    products,
    brands,
    isLoading,
    searchQuery,
    setSearchQuery,
    activeBrand,
    setActiveBrand,
    sortBy,
  } = useStore();
  const { t } = useI18n();
  const [filterOpen, setFilterOpen] = useState(false);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const matched = products.filter((p) => {
      const matchesBrand = activeBrand === "all" || p.brand === activeBrand;
      const matchesQuery =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.brand.toLowerCase().includes(query) ||
        p.categories.some((c) => c.toLowerCase().includes(query));
      return matchesBrand && matchesQuery;
    });

    if (!query && activeBrand === "all" && sortBy === "featured") {
      return matched.filter((p) => p.trending);
    }
    return sortProductList(matched, sortBy);
  }, [products, searchQuery, activeBrand, sortBy]);

  const hasQuery = searchQuery.trim().length > 0;

  return (
    <div className="space-y-5">
      {/* Search + Sort Filter Row */}
      <div className="flex items-center gap-2.5">
        <label className="glass-control flex h-11 flex-1 items-center gap-2 rounded-full px-3.5 focus-within:border-[var(--border-strong)]">
          <Search className="h-4.5 w-4.5 shrink-0 text-[var(--hint-color)]" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-[var(--text-color)] placeholder:text-[var(--hint-color)] focus:outline-none"
          />
          {hasQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--border-subtle)] text-[var(--text-color)]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </label>

        <button
          type="button"
          onClick={() => {
            haptic("light");
            setFilterOpen(true);
          }}
          aria-label={t("sortTitle")}
          className="glass-control relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--text-color)] transition-transform active:scale-90"
        >
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          {sortBy !== "featured" ? (
            <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[var(--primary-blue)]" />
          ) : null}
        </button>
      </div>

      {/* Hero Promo Banner */}
      <section className="relative flex min-h-[156px] items-center overflow-hidden rounded-[26px] bg-gradient-to-br from-[#2d2e33] via-[#15161a] to-[#0d0e11] p-5 text-white shadow-lg md:min-h-[210px] md:p-8">
        <div className="relative z-2 max-w-[60%] md:max-w-[52%]">
          <h2 className="mb-1.5 whitespace-pre-line text-[20px] font-extrabold leading-[1.14] tracking-[-0.02em] md:text-[32px]">
            {t("heroTitle")}
          </h2>
          <p className="mb-3.5 text-[12px] leading-snug text-white/75 md:mb-5 md:text-[14.5px]">
            {t("heroDesc")}
          </p>
          <Link
            to="/shop/all"
            onClick={() => haptic("light")}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/35 bg-gradient-to-b from-white/25 to-white/10 px-4 text-[12px] font-bold text-white shadow-lg backdrop-blur-xl transition-transform active:scale-95 md:px-5 md:text-[13px]"
          >
            <span>{t("shopNow")}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <img
          src="/assets/images/sneaker-nb530.jpg"
          alt="New Balance 530 Featured"
          className="pointer-events-none absolute -right-3 -bottom-2 aspect-square w-[52%] max-w-[200px] -rotate-12 scale-105 rounded-full object-contain drop-shadow-2xl md:right-8 md:max-w-[260px]"
        />
      </section>

      {/* Brand Filter Strip */}
      <div
        role="tablist"
        aria-label="Filter by brand"
        className="grid grid-cols-4 gap-2.5 sm:grid-cols-5 md:flex md:flex-wrap md:gap-3"
      >
        {brands.map((brand) => {
          const isActive = activeBrand === brand.slug;
          return (
            <button
              key={brand.slug}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                haptic("light");
                setActiveBrand(brand.slug);
              }}
              className="group flex flex-col items-center gap-1.5 md:min-w-[84px]"
            >
              <span
                className={`flex aspect-[1.08] w-full items-center justify-center rounded-[18px] border-[1.5px] transition-all group-active:scale-95 ${
                  isActive
                    ? "border-[var(--text-color)] bg-[var(--bg-color)] text-[var(--text-color)] shadow-sm"
                    : "border-transparent bg-[var(--secondary-bg)] text-[var(--text-color)]"
                }`}
              >
                <BrandIcon slug={brand.slug} />
              </span>
              <span
                className={`text-[11px] whitespace-nowrap ${
                  isActive
                    ? "font-bold text-[var(--text-color)]"
                    : "font-semibold text-[var(--hint-color)]"
                }`}
              >
                {brand.slug === "all" ? (brand.name.includes("/") ? t("seeAll") : brand.name) : brand.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Section Header */}
      <div className="flex items-baseline justify-between">
        <h3 className="m-0 text-[17px] font-bold tracking-tight text-[var(--text-color)] md:text-[20px]">
          {hasQuery ? t("searchResults") : t("trendingNow")}
        </h3>
        <Link
          to="/shop/all"
          onClick={() => haptic("light")}
          className="inline-flex min-h-10 items-center text-[13px] font-semibold text-[var(--hint-color)] hover:text-[var(--text-color)]"
        >
          {t("seeAll")}
        </Link>
      </div>

      {/* Product Grid */}
      {isLoading ? (
        <ProductGridSkeleton count={4} />
      ) : filteredProducts.length === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" aria-hidden="true" />}
          title={t("noResultsTitle")}
          description={t("noResultsDesc")}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-4">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      <FilterModal open={filterOpen} onOpenChange={setFilterOpen} />
    </div>
  );
}
