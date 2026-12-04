import { Heart, Minus, Plus, Share2, ShoppingBag, Star } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { Product } from "@/shared/api/types";
import { useI18n } from "@/shared/i18n/useI18n";
import {
  haptic,
  setTelegramMainButton,
  showTelegramAlert,
} from "@/shared/telegram/tgClient";
import { EmptyState } from "@/shared/ui/EmptyState";
import { useToast } from "@/shared/ui/Toast";
import { formatMoney, resolveAssetUrl } from "@/shared/utils/format";
import { useCart } from "@/features/cart/CartContext";
import { SizeGuideModal } from "@/features/product/SizeGuideModal";
import { useStore } from "@/features/store/StoreContext";

function ProductDetailContent({ product }: { product: Product }) {
  const { settings, trackProductEvent } = useStore();
  const { addToCart, isFavorite, toggleFavorite } = useCart();
  const { t, loc } = useI18n();
  const { showToast } = useToast();

  const [colorIndex, setColorIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState<number>(() =>
    product.sizes.includes(38) ? 38 : (product.sizes[0] ?? 40)
  );
  const [qty, setQty] = useState(1);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);

  const trackedIdRef = useRef<string | number | null>(null);

  useEffect(() => {
    if (trackedIdRef.current !== product.id) {
      trackedIdRef.current = product.id;
      trackProductEvent(product.id, "view");
    }
  }, [product.id, trackProductEvent]);

  const handleAdd = useCallback(() => {
    if (product.stockQty <= 0) return;
    addToCart(product.id, colorIndex, selectedSize, qty);
  }, [product, colorIndex, selectedSize, qty, addToCart]);

  // Sync native Telegram MainButton on Product Detail screen
  useEffect(() => {
    if (product.stockQty <= 0) {
      setTelegramMainButton({ visible: false });
      return;
    }
    setTelegramMainButton({
      visible: true,
      text: `${t("addToCart")} • ${formatMoney(product.price * qty, settings)}`,
      onClick: handleAdd,
    });
    return () => {
      setTelegramMainButton({ visible: false });
    };
  }, [product.price, product.stockQty, qty, settings, t, handleAdd]);

  const colors = product.colors.length
    ? product.colors
    : [{ name: "Default", hex: "#18181b", image: product.primaryImage }];
  const activeColor = colors[colorIndex] ?? colors[0]!;
  const fav = isFavorite(product);
  const hasDiscount = Boolean(product.originalPrice && product.originalPrice > product.price);
  const inStock = product.stockQty > 0;

  const handleShare = () => {
    haptic("light");
    const msg = `${product.name} — ${formatMoney(product.price, settings)}`;
    if (navigator.clipboard && window.isSecureContext) {
      void navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    if (!showTelegramAlert(msg)) {
      showToast(msg);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:items-start md:gap-10">
      {/* Left Column: Gallery + Color Thumbnails */}
      <div>
        <div className="relative mb-3 aspect-[1.12] overflow-hidden rounded-[26px] bg-[var(--media-bg)]">
          <img
            src={resolveAssetUrl(activeColor.image)}
            alt={`${product.name} — ${activeColor.name}`}
            className="h-full w-full object-cover transition-transform duration-300"
          />

          <span className="absolute bottom-3 left-3 rounded-full border border-white/25 bg-[#111216]/65 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md tabular-nums">
            {colorIndex + 1}/{colors.length}
          </span>

          {/* Floating Liquid Glass Favorite & Share Actions */}
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleFavorite(product.id)}
              aria-pressed={fav}
              aria-label={t("favoritesTitle")}
              className="glass-control inline-flex h-11 w-11 items-center justify-center rounded-full text-[#111111] transition-transform active:scale-90 dark:text-white"
            >
              <Heart
                className="h-5 w-5"
                fill={fav ? "currentColor" : "none"}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share"
              className="glass-control inline-flex h-11 w-11 items-center justify-center rounded-full text-[#111111] transition-transform active:scale-90 dark:text-white"
            >
              <Share2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto py-1">
          {colors.map((col, idx) => {
            const active = idx === colorIndex;
            return (
              <button
                key={`${col.name}-${idx}`}
                type="button"
                onClick={() => {
                  haptic("light");
                  setColorIndex(idx);
                }}
                aria-label={col.name}
                aria-pressed={active}
                className={`h-14 w-15 shrink-0 overflow-hidden rounded-[12px] border-2 bg-[var(--media-bg)] transition-all ${
                  active
                    ? "border-[var(--text-color)] opacity-100"
                    : "border-transparent opacity-70 hover:opacity-100"
                }`}
              >
                <img
                  src={resolveAssetUrl(col.image)}
                  alt={col.name}
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Column: Info, Sizes, Colors, Add to Cart */}
      <div className="space-y-5">
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--hint-color)]">
              {product.brand}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                inStock
                  ? "bg-emerald-500/12 text-[var(--success-color)]"
                  : "bg-red-500/12 text-[var(--danger-color)]"
              }`}
            >
              {inStock ? `${t("inStock")} (${product.stockQty})` : t("outOfStock")}
            </span>
          </div>

          <h2 className="mb-2 text-[22px] font-extrabold tracking-tight text-[var(--text-color)] md:text-[28px]">
            {product.name}
          </h2>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-baseline gap-2.5 tabular-nums">
              <span className="text-[22px] font-extrabold text-[var(--text-color)]">
                {formatMoney(product.price, settings)}
              </span>
              {hasDiscount ? (
                <>
                  <span className="text-[14px] text-[var(--hint-color)] line-through">
                    {formatMoney(product.originalPrice, settings)}
                  </span>
                  <span className="rounded-full bg-[#111216] px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-white dark:text-[#111111]">
                    -{product.discountPercent}%
                  </span>
                </>
              ) : null}
            </div>

            <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
              <Star
                className="h-4 w-4 fill-[var(--star-color)] text-[var(--star-color)]"
                aria-hidden="true"
              />
              <span>{Number(product.rating || 4.8).toFixed(1)}</span>
              <span className="font-medium text-[var(--hint-color)]">
                ({product.reviews || 0})
              </span>
            </div>
          </div>

          <p className="m-0 text-[13.5px] leading-relaxed text-[var(--hint-color)]">
            {loc(product.description)}
          </p>
        </div>

        {/* Size Selector */}
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[14px] font-bold text-[var(--text-color)]">
              {t("size")} (EU)
            </span>
            <button
              type="button"
              onClick={() => {
                haptic("light");
                setSizeGuideOpen(true);
              }}
              className="min-h-10 text-[12.5px] font-semibold text-[var(--hint-color)] underline hover:text-[var(--text-color)]"
            >
              {t("sizeGuide")}
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-4 lg:grid-cols-6">
            {product.sizes.map((sz) => {
              const active = sz === selectedSize;
              return (
                <button
                  key={sz}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    haptic("light");
                    setSelectedSize(sz);
                  }}
                  className={`min-h-11 rounded-[12px] border-[1.5px] text-[13px] font-bold tabular-nums transition-all active:scale-95 ${
                    active
                      ? "border-[var(--btn-color)] bg-[var(--btn-color)] text-[var(--btn-text-color)] shadow-sm"
                      : "border-transparent bg-[var(--secondary-bg)] text-[var(--text-color)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>
        </div>

        {/* Color Swatches */}
        <div>
          <div className="mb-2 text-[14px] font-bold text-[var(--text-color)]">
            {t("color")}:{" "}
            <span className="font-medium text-[var(--hint-color)]">{activeColor.name}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {colors.map((col, idx) => {
              const active = idx === colorIndex;
              return (
                <button
                  key={`${col.name}-swatch-${idx}`}
                  type="button"
                  aria-label={col.name}
                  aria-pressed={active}
                  onClick={() => {
                    haptic("light");
                    setColorIndex(idx);
                  }}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full"
                >
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full border-2 p-0.5 transition-transform ${
                      active
                        ? "scale-110 border-[var(--text-color)]"
                        : "border-[var(--border-subtle)]"
                    }`}
                  >
                    <span
                      className="h-full w-full rounded-full"
                      style={{ backgroundColor: col.hex }}
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Qty Stepper + Add to Cart CTA */}
        <div className="flex items-center gap-3 pt-2">
          <div className="inline-flex h-12 items-center gap-2 rounded-full bg-[var(--secondary-bg)] px-2">
            <button
              type="button"
              onClick={() => {
                haptic("light");
                setQty((q) => Math.max(1, q - 1));
              }}
              aria-label="Decrease quantity"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-color)] active:bg-[var(--border-subtle)]"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-6 text-center text-[15px] font-bold tabular-nums">{qty}</span>
            <button
              type="button"
              onClick={() => {
                haptic("light");
                setQty((q) => Math.min(20, q + 1));
              }}
              aria-label="Increase quantity"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-color)] active:bg-[var(--border-subtle)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            disabled={!inStock}
            onClick={handleAdd}
            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[var(--btn-color)] px-5 text-[14.5px] font-bold text-[var(--btn-text-color)] shadow-lg transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShoppingBag className="h-4.5 w-4.5" aria-hidden="true" />
            <span>
              {inStock
                ? `${t("addToCart")} • ${formatMoney(product.price * qty, settings)}`
                : t("outOfStock")}
            </span>
          </button>
        </div>
      </div>

      <SizeGuideModal open={sizeGuideOpen} onOpenChange={setSizeGuideOpen} />
    </div>
  );
}

export function ProductDetailView() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { products, findProduct } = useStore();
  const { t } = useI18n();

  const product = useMemo(
    () => (slug ? findProduct(slug) : undefined) ?? products[0],
    [slug, findProduct, products]
  );

  if (!product) {
    return (
      <EmptyState
        icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
        title={t("noResultsTitle")}
        description={t("noResultsDesc")}
        actionLabel={t("browseSneakers")}
        onAction={() => navigate("/shop")}
      />
    );
  }

  return <ProductDetailContent key={product.slug} product={product} />;
}
