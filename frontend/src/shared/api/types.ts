export type Lang = "en" | "uz";
export type ThemeMode = "light" | "dark";
export type StaffRole = "admin" | "moderator" | "customer";
export type OrderStatus = "new" | "confirmed" | "delivering" | "completed" | "cancelled";
export type DeliveryMethod = "courier" | "pickup";
export type SortMode = "featured" | "price-asc" | "price-desc" | "rating";

export interface LocalizedText {
  en: string;
  uz: string;
}

export interface ColorVariant {
  name: string;
  hex: string;
  image: string;
}

export interface Brand {
  id: number;
  slug: string;
  name: string;
  icon_svg?: string | null;
}

export interface Category {
  id: number;
  slug: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  image: string;
}

export interface StoreSettings {
  store_name: string;
  currency: "EUR" | "USD" | "UZS";
  currency_symbol: string;
  delivery_fee: number;
  free_delivery_threshold: number;
  contact_phone: string;
  instagram_handle: string;
  store_address: string;
}

export interface Product {
  id: number | string;
  slug: string;
  name: string;
  shortName: string;
  brand: string;
  price: number;
  originalPrice?: number | null;
  discountPercent: number;
  rating: number;
  reviews: number;
  trending: boolean;
  categories: string[];
  sizes: number[];
  description: LocalizedText;
  colors: ColorVariant[];
  primaryImage: string;
  stockQty: number;
  isActive: boolean;
}

export interface ProductAdmin extends Product {
  id: number;
  viewsCount: number;
  cartAddsCount: number;
  ordersCount: number;
  unitsSold: number;
  revenueTotal: number;
  conversionRate: number;
  deletedAt: string | null;
  createdAt: string;
}

export interface StoreBootstrapResponse {
  products: Product[];
  brands: Brand[];
  categories: Category[];
  settings: StoreSettings;
  viewer_role: StaffRole;
}

export interface PromoValidationResponse {
  valid: boolean;
  code: string;
  discount_type: "percent" | "fixed" | null;
  discount_value: number;
  discount_amount: number;
  final_total: number;
  message: string;
}

export interface PromoCode {
  id: number;
  code: string;
  discount_type: "percent" | "fixed";
  discount_value: number;
  min_order_amount: number;
  max_uses: number | null;
  used_count: number;
  per_user_limit: number;
  expires_at: string | null;
  is_active: boolean;
  note: string | null;
  created_at: string;
}

export interface PromoRecipient {
  telegram_id: number;
  full_name: string;
  username: string | null;
}

export interface OrderItem {
  id?: number;
  product_id: number | string | null;
  product_slug: string;
  product_name: string;
  color_name: string;
  size: number;
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface Order {
  id?: number;
  order_number: string;
  user_telegram_id?: number;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  delivery_method: DeliveryMethod | string;
  note: string | null;
  subtotal_amount: number;
  discount_amount: number;
  delivery_fee: number;
  total_amount: number;
  currency: string;
  promo_code_text: string | null;
  status: OrderStatus | string;
  items: OrderItem[];
  created_at: string;
}

export interface AuthUser {
  telegram_id: number;
  first_name: string;
  last_name: string;
  username: string;
  role: StaffRole;
  permissions: string[];
  token?: string | null;
}

export interface AdminUser {
  id: number;
  telegram_id: number;
  username: string | null;
  full_name: string;
  phone_number: string | null;
  role: StaffRole;
  is_locked_by_env: boolean;
  is_registered: boolean;
  is_subscribed: boolean;
  created_at: string;
}

export interface AuditLog {
  id: number;
  actor_telegram_id: number;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface ProductStatRow {
  id: number;
  slug: string;
  name: string;
  brand_slug: string;
  primary_image: string;
  price: number;
  original_price: number | null;
  discount_percent: number;
  stock_qty: number;
  is_active: boolean;
  views_count: number;
  cart_adds_count: number;
  orders_count: number;
  units_sold: number;
  revenue_total: number;
  conversion_rate: number;
}

export interface DailySeriesPoint {
  date: string;
  revenue: number;
  orders: number;
  views: number;
}

export interface DashboardOverview {
  kpis: {
    total_revenue: number;
    total_orders: number;
    valid_orders: number;
    avg_order_value: number;
    active_products: number;
    discounted_products: number;
    total_views: number;
    total_cart_adds: number;
    conversion_rate: number;
    total_users: number;
    registered_users: number;
  };
  status_breakdown: Record<string, number>;
  daily_series: DailySeriesPoint[];
  top_selling: ProductStatRow[];
  top_viewed: ProductStatRow[];
  currency: string;
  currency_symbol: string;
}

export interface CartItem {
  productId: number | string;
  colorIndex: number;
  size: number;
  qty: number;
}
