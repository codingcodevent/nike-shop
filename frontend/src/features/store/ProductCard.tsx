import { Heart, Star } from "lucide-react";
import { Link } from "react-router-dom";
import type { Product } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import { formatMoney, resolveAssetUrl } from "@/shared/utils/format";
import { useCart } from "@/features/cart/CartContext";
import { useStore } from "@/features/store/StoreContext";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { settings } = useStore();
  const { isFavorite, toggleFavorite } = useCart();
  const { t } = useI18n();

  const fav = isFavorite(product);
  const primaryImage = resolveAssetUrl(product.colors[0]?.image || product.primaryImage);
  const hasDiscount = Boolean(product.originalPrice && product.originalPrice > product.price);

  return (
    <article className="group relative flex flex-col rounded-[20px] bg-[var(--secondary-bg)] p-2.5 transition-transform duration-150 hover:-translate-y-0.5 active:scale-[0.98]">
      {/* Accessible 44x44px hit target wrapping sleek 32px Liquid Glass favorite circle */}
      <button
        type="button"
        onClick={() => toggleFavorite(product.id)}
        aria-pressed={fav}
        aria-label={`${fav ? "Remove from" : "Add to"} ${t("favoritesTitle")}: ${product.name}`}
        className="absolute top-2.5 right-2.5 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-2"
      >
        <span
          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/85 bg-gradient-to-b from-white/85 to-[#f4f6fa]/65 text-[#111111] shadow-md backdrop-blur-md transition-transform group-hover:scale-105 ${
            fav ? "scale-105" : ""
          }`}
        >
          <Heart
            className="h-4 w-4"
            fill={fav ? "currentColor" : "none"}
            strokeWidth={2.1}
            aria-hidden="true"
          />
        </span>
      </button>

      <Link
        to={`/product/${product.slug}`}
        className="flex flex-1 flex-col rounded-[14px] focus-visible:outline-2"
      >
        <div className="relative mb-2.5 flex aspect-[1.05] w-full items-center justify-center overflow-hidden rounded-[14px] bg-[var(--media-bg)]">
          {hasDiscount ? (
            <span className="absolute top-2 left-2 z-1 rounded-full border border-white/30 bg-[#111216]/75 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
              {product.discountPercent ? `-${product.discountPercent}%` : "SALE"}
            </span>
          ) : null}

          {product.stockQty <= 0 ? (
            <span className="absolute bottom-2 left-2 z-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-white">
              {t("outOfStock")}
            </span>
          ) : null}

          <img
            src={primaryImage}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>

        <h4 className="mb-1 truncate text-[13.5px] font-semibold leading-snug text-[var(--text-color)]">
          {product.shortName || product.name}
        </h4>

        <div className="mt-auto flex items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
            <span className="text-[14px] font-extrabold text-[var(--text-color)]">
              {formatMoney(product.price, settings)}
            </span>
            {hasDiscount ? (
              <span className="text-[11px] font-medium text-[var(--hint-color)] line-through">
                {formatMoney(product.originalPrice, settings)}
              </span>
            ) : null}
          </div>

          <span className="hidden items-center gap-0.5 text-[11px] font-semibold text-[var(--hint-color)] sm:inline-flex">
            <Star className="h-3 w-3 fill-[var(--star-color)] text-[var(--star-color)]" aria-hidden="true" />
            {Number(product.rating || 4.8).toFixed(1)}
          </span>
        </div>
      </Link>
    </article>
  );
}
