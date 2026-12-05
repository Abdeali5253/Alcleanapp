export interface ProductOption {
  name: string;
  values: string[];
}

export interface ProductVariant {
  code: string;
  adItemId?: string;
  title: string;
  option1?: string;
  option2?: string;
  price: number;
  weightGrams?: number;
  photo?: string;
  available: boolean;
  availableQty: number | null;
}

export interface Product {
  id: string;
  handle: string;
  title: string;
  url?: string;
  price: number;
  priceFrom: number;
  priceTo: number;
  originalPrice: number | null;
  onSale: boolean;
  discountPercent: number;
  image: string;
  images: string[];
  inStock: boolean;
  quantityAvailable: number;
  lowStock: boolean;
  description: string;
  descriptionHtml?: string;
  tags: string[];
  productType: string;
  category: string;
  subcategory: string;
  sku: string | null;
  brand: string | null;
  vendor: string | null;
  weight: string | null;
  isNew: boolean;
  variantId: string;
  options: ProductOption[];
  variants: ProductVariant[];
  collections: string[];
  faq?: unknown;
  seo?: { title?: string; description?: string };
  sizeCard?: boolean;
}

export interface SiteConfig {
  code: string;
  channel: "ios" | "android";
  name: string;
  domain: string;
  currency: string;
  shows_quantity: boolean;
  made_to_order: boolean;
  delivery: { flat_cities: string[]; flat_charge: number };
  cities: string[];
  cache_seconds: number;
}

export interface StoreCollection {
  handle: string;
  title: string;
  url: string;
  image?: string;
  parent?: string | null;
  products?: number;
  description?: string;
  items?: Product[];
}

export interface QuoteBadLine {
  code: string;
  reason: string;
  available?: number;
}

export interface DeliveryQuote {
  ok: true;
  site: string;
  city: string;
  method: string;
  courier: string;
  items_total: number;
  lines: Array<{ code: string; qty: number; price: number; amount: number; handle: string }>;
  cod: number;
  prepaid: number;
  weight_grams: number;
  coupon?: { code: string; ok: boolean; discount: number; free_delivery: boolean; label: string; message: string };
  bad?: QuoteBadLine[];
}

export interface CustomerAccount {
  name: string;
  mobile: string;
  mobile_local?: string;
  email?: string;
  since?: string;
  orders?: number;
  addresses?: Array<{ name: string; address: string; city: string; last_used?: string }>;
}

export interface AccountOrder {
  id: string | number;
  order_number: string;
  status: string;
  status_label?: string;
  stage?: "received" | "on_the_way" | "delivered" | "cancelled";
  created_at?: string;
  total: number;
  items_total?: number;
  discount?: number;
  delivery_charge?: number;
  delivery?: { by?: string; name?: string; phone?: string; courier?: string; tracking_number?: string };
  tracking_url?: string;
  timeline?: Array<{
    status?: string;
    label?: string;
    details?: string;
    timestamp?: string;
    completed?: boolean;
    location?: string;
    courier?: string;
  }>;
  lines?: Array<{ code: string; qty: number; title?: string; photo?: string; price?: number; available?: boolean }>;
  reorder?: Array<{ code: string; qty: number }>;
}

export interface ApiFailure {
  ok: false;
  error: string;
  message?: string;
  retry_after?: number;
  tries_left?: number;
  bad?: QuoteBadLine[];
}

export class StorefrontError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: ApiFailure,
  ) {
    super(message);
  }
}
