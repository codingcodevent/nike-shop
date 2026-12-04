import { Heart } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useI18n } from "@/shared/i18n/useI18n";
import { EmptyState } from "@/shared/ui/EmptyState";
import { findProductByIdOrSlug } from "@/features/cart/cartPricing";
import { useCart } from "@/features/cart/CartContext";
import { ProductCard } from "@/features/store/ProductCard";
import { useStore } from "@/features/store/StoreContext";

export function FavoritesView() {
  const navigate = useNavigate();
  const { products } = useStore();
  const { favorites } = useCart();
  const { t } = useI18n();

  const favProducts = useMemo(() => {
    return favorites
      .map((id) => findProductByIdOrSlug(products, id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
  }, [favorites, products]);

  if (favProducts.length === 0) {
    return (
      <EmptyState
        icon={<Heart className="h-6 w-6" aria-hidden="true" />}
        title={t("emptyFavTitle")}
        description={t("emptyFavDesc")}
        actionLabel={t("browseSneakers")}
        onAction={() => navigate("/shop")}
      />
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 md:gap-4">
      {favProducts.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
