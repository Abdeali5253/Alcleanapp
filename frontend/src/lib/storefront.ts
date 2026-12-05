import { Capacitor } from "@capacitor/core";
import { BACKEND_URL } from "./base-url";
import { brand, brandStorageKey } from "../config/brand";
import { rankProductsByQuery } from "./product-search";
import {
  AccountOrder,
  ApiFailure,
  CustomerAccount,
  DeliveryQuote,
  Product,
  ProductVariant,
  SiteConfig,
  StoreCollection,
  StorefrontError,
} from "../types/storefront";

const API_ROOT = `${BACKEND_URL}/api/storefront/v1`;
const CACHE_PREFIX = `${brandStorageKey("erp_cache_v1")}:`;

interface CacheEntry { etag?: string; expiresAt: number; payload: unknown }

function appPlatform(): "ios" | "android" | "web" {
  const value = Capacitor.getPlatform();
  return value === "ios" || value === "android" ? value : "web";
}

function maxAge(headers: Headers): number {
  const match = headers.get("cache-control")?.match(/max-age=(\d+)/i);
  return match ? Number(match[1]) * 1000 : 300_000;
}

function readCache(key: string): CacheEntry | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as CacheEntry) : null;
  } catch { return null; }
}

function writeCache(key: string, entry: CacheEntry): void {
  try { localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(entry)); } catch {}
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  options: { cache?: boolean; token?: string } = {},
): Promise<T> {
  const method = init.method || "GET";
  const key = `${method}:${path}`;
  const cached = options.cache ? readCache(key) : null;
  if (cached && cached.expiresAt > Date.now()) return cached.payload as T;
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.set("X-App-Platform", appPlatform());
  headers.set("X-Storefront-Site", brand.code);
  if (init.body) headers.set("Content-Type", "application/json");
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  if (cached?.etag) headers.set("If-None-Match", cached.etag);
  let response: Response;
  try {
    response = await fetch(`${API_ROOT}${path}`, { ...init, headers });
  } catch (error) {
    if (cached) return cached.payload as T;
    throw error;
  }
  if (response.status === 304 && cached) {
    const refreshed = { ...cached, expiresAt: Date.now() + maxAge(response.headers) };
    writeCache(key, refreshed);
    return refreshed.payload as T;
  }
  const payload = (await response.json().catch(() => ({ ok: false, error: "bad_response" }))) as T | ApiFailure;
  if (!response.ok || (payload as ApiFailure).ok === false) {
    const failure = payload as ApiFailure;
    throw new StorefrontError(response.status, failure.error || "request_failed", failure.message || "Request failed", failure);
  }
  if (options.cache) {
    writeCache(key, {
      etag: response.headers.get("etag") || undefined,
      expiresAt: Date.now() + maxAge(response.headers),
      payload,
    });
  }
  return payload as T;
}

function mapVariant(raw: any): ProductVariant {
  return {
    code: String(raw.code || ""),
    adItemId: raw.ad_item_id || undefined,
    title: String(raw.title || ""),
    option1: raw.option1 || undefined,
    option2: raw.option2 || undefined,
    price: Number(raw.price || 0),
    weightGrams: raw.weight_grams == null ? undefined : Number(raw.weight_grams),
    photo: raw.photo || undefined,
    available: Boolean(raw.available),
    availableQty: raw.available_qty == null ? null : Number(raw.available_qty),
  };
}

export function mapProduct(raw: any): Product {
  const variants = Array.isArray(raw.variants) ? raw.variants.map(mapVariant) : [];
  const availableVariants = variants.filter((variant: ProductVariant) => variant.available);
  const first = availableVariants[0] || variants[0];
  const images = Array.from(new Set([raw.photo, ...variants.map((variant: ProductVariant) => variant.photo)].filter(Boolean))) as string[];
  const collections = Array.isArray(raw.collections) ? raw.collections.map(String) : [];
  const priceFrom = Number(raw.price_from ?? first?.price ?? 0);
  const priceTo = Number(raw.price_to ?? priceFrom);
  const knownQuantities = availableVariants.map((variant: ProductVariant) => variant.availableQty).filter((value: number | null): value is number => value != null);
  return {
    id: String(raw.handle || first?.code || ""),
    handle: String(raw.handle || ""),
    title: String(raw.title || ""),
    url: raw.url,
    price: Number(first?.price || priceFrom),
    priceFrom,
    priceTo,
    originalPrice: null,
    onSale: false,
    discountPercent: 0,
    image: String(raw.photo || first?.photo || ""),
    images,
    inStock: Boolean(raw.available ?? availableVariants.length),
    quantityAvailable: knownQuantities.length ? Math.max(...knownQuantities) : 999,
    lowStock: knownQuantities.length > 0 && Math.max(...knownQuantities) <= 5,
    description: String(raw.description || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
    descriptionHtml: raw.description || undefined,
    tags: [],
    productType: "",
    category: collections[0] || "all",
    subcategory: collections[1] || collections[0] || "",
    sku: first?.code || null,
    brand: brand.name,
    vendor: brand.name,
    weight: first?.weightGrams ? `${first.weightGrams} g` : null,
    isNew: false,
    variantId: first?.code || "",
    options: Array.isArray(raw.options) ? raw.options : [],
    variants,
    collections,
    faq: raw.faq,
    seo: raw.seo,
    sizeCard: Boolean(raw.size_card),
  };
}

export async function getSite(): Promise<SiteConfig> {
  const data = await request<{ ok: true; site: SiteConfig }>("/site", {}, { cache: true });
  return data.site;
}

export async function getCollections(): Promise<StoreCollection[]> {
  const data = await request<{ ok: true; collections: StoreCollection[] }>("/collections", {}, { cache: true });
  return data.collections || [];
}

export type ProductProgressCallback = (products: Product[]) => void;

export async function getAllProducts(
  limit = 100,
  onProgress?: ProductProgressCallback,
): Promise<Product[]> {
  const perPage = Math.min(100, Math.max(1, limit));
  const result: Product[] = [];
  let page = 1;
  let total = Infinity;
  while (result.length < Math.min(limit, total)) {
    const data = await request<any>(`/products?page=${page}&per_page=${perPage}`, {}, { cache: true });
    const batch = (data.products || []).map(mapProduct);
    result.push(...batch);
    onProgress?.(result.slice(0, limit));
    total = Number(data.total ?? result.length);
    if (!batch.length || result.length >= total) break;
    page += 1;
  }
  return (await canonicalizeProducts(result)).slice(0, limit);
}

export async function getProductsByCollection(
  handle: string,
  limit = 100,
  onProgress?: ProductProgressCallback,
): Promise<Product[]> {
  const result: Product[] = [];
  const perPage = Math.min(100, Math.max(1, limit));
  let page = 1;
  let total = Infinity;
  while (result.length < Math.min(limit, total)) {
    const data = await request<any>(`/collections/${encodeURIComponent(handle)}?page=${page}&per_page=${perPage}`, {}, { cache: true });
    const collection = data.collection || data;
    const batch = (collection.items || data.items || []).map(mapProduct);
    result.push(...batch);
    onProgress?.(result.slice(0, limit));
    total = Number(collection.total ?? data.total ?? result.length);
    if (!batch.length || result.length >= total) break;
    page += 1;
  }
  return (await canonicalizeProducts(result)).slice(0, limit);
}

export async function getProductById(handle: string): Promise<Product | null> {
  try {
    const canonicalHandle = handle.split("?")[0];
    const data = await request<any>(`/products/${encodeURIComponent(canonicalHandle)}`, {}, { cache: true });
    return data.product ? mapProduct(data.product) : null;
  } catch (error) {
    if (error instanceof StorefrontError && error.status === 404) return null;
    throw error;
  }
}

async function searchProductsFromEndpoint(
  query: string,
  limit = 100,
  onProgress?: ProductProgressCallback,
): Promise<Product[]> {
  const result: Product[] = [];
  const perPage = Math.min(100, Math.max(1, limit));
  let page = 1;
  let total = Infinity;
  while (result.length < Math.min(limit, total)) {
    const data = await request<any>(`/search?q=${encodeURIComponent(query)}&page=${page}&per_page=${perPage}`, {}, { cache: true });
    const batch = (data.products || []).map(mapProduct);
    result.push(...batch);
    onProgress?.(result.slice(0, limit));
    total = Number(data.total ?? result.length);
    if (!batch.length || result.length >= total) break;
    page += 1;
  }
  return canonicalizeProducts(result.slice(0, limit));
}

export async function searchProducts(
  query: string,
  limit = 100,
  onProgress?: ProductProgressCallback,
): Promise<Product[]> {
  let catalogue: Product[] = [];
  let endpointResults: Product[] = [];

  const publish = () => {
    onProgress?.(
      rankProductsByQuery([...catalogue, ...endpointResults], query).slice(0, limit),
    );
  };

  const catalogueRequest = getAllProducts(500, (products) => {
    catalogue = products;
    publish();
  }).then((products) => {
    catalogue = products;
    publish();
    return products;
  });

  const endpointRequest = searchProductsFromEndpoint(
    query,
    Math.max(100, limit),
    (products) => {
      endpointResults = products;
      publish();
    },
  ).then((products) => {
    endpointResults = products;
    publish();
    return products;
  });

  const [catalogueResult, endpointResult] = await Promise.allSettled([
    catalogueRequest,
    endpointRequest,
  ]);
  if (catalogueResult.status === "rejected" && endpointResult.status === "rejected") {
    throw endpointResult.reason;
  }

  return rankProductsByQuery([...catalogue, ...endpointResults], query).slice(0, limit);
}

export async function resolveStorePath(path: string): Promise<any> {
  const data = await request<any>(`/resolve?path=${encodeURIComponent(path)}`, {}, { cache: true });
  return data.resolve;
}

export interface QuotationRequest {
  company: string;
  contact_person: string;
  mobile: string;
  email?: string;
  city: string;
  message?: string;
  items?: Array<{ code: string; qty: number; note?: string }>;
  request_id: string;
}

export async function submitQuotation(input: QuotationRequest): Promise<{
  reference: string;
  inquiry_id: number;
  reply_within_hours: number;
  duplicate: boolean;
}> {
  return request("/quotations", { method: "POST", body: JSON.stringify(input) });
}

export async function getBestSellers(limit = 12): Promise<Product[]> {
  try { return await getProductsByCollection("best-sellers", limit); }
  catch { return (await getAllProducts(limit)).filter((product) => product.inStock); }
}

export async function getProductRecommendations(productId: string, limit = 8): Promise<Product[]> {
  const product = await getProductById(productId);
  if (!product) return [];
  const collection = product.collections[0];
  const products = collection ? await getProductsByCollection(collection, limit + 1) : await getAllProducts(limit + 1);
  return products.filter((candidate) => candidate.handle !== product.handle && candidate.inStock).slice(0, limit);
}

function dedupeProducts(products: Product[]): Product[] {
  return Array.from(new Map(products.map((product) => [product.handle.split("?")[0].toLowerCase(), product])).values());
}

async function canonicalizeProducts(products: Product[]): Promise<Product[]> {
  const canonical = await Promise.all(products.map(async (product) => {
    if (!product.sizeCard && !product.handle.includes("?")) return product;
    try {
      const resolved = await resolveStorePath(`/products/${product.handle}`);
      if (resolved?.type !== "product" || !resolved.handle) return product;
      return (await getProductById(resolved.handle)) || product;
    } catch { return product; }
  }));
  return dedupeProducts(canonical);
}

export async function getCustomer(token: string): Promise<CustomerAccount> {
  const data = await request<{ ok: true; customer: CustomerAccount }>("/account", {}, { token });
  return data.customer;
}

export async function startMobileAuth(mobile: string): Promise<{ mobile: string; sent: boolean; expires_in: number; resend_in: number; test_code?: string }> {
  return request<any>("/auth/start", { method: "POST", body: JSON.stringify({ mobile }) });
}

export async function verifyMobileAuth(mobile: string, code: string, device: string): Promise<{ token: string; expires_at: string; max_age: number; customer: CustomerAccount }> {
  return request<any>("/auth/verify", { method: "POST", body: JSON.stringify({ mobile, code, device }) });
}

export async function signOutCustomer(token: string): Promise<void> {
  await request<any>("/auth/sign-out", { method: "POST" }, { token });
}

export async function updateCustomer(token: string, customer: { name: string; email?: string }): Promise<CustomerAccount> {
  const data = await request<any>("/account", { method: "PUT", body: JSON.stringify({ customer }) }, { token });
  return data.customer;
}

export async function deleteCustomer(token: string): Promise<void> {
  await request<any>("/account", { method: "DELETE", body: JSON.stringify({ confirm: true }) }, { token });
}

export async function getAccountOrders(token: string, page = 1, perPage = 20): Promise<{ orders: AccountOrder[]; total: number }> {
  const data = await request<any>(`/account/orders?page=${page}&per_page=${perPage}`, {}, { token });
  return { orders: data.orders || [], total: Number(data.total || 0) };
}

export async function quoteDelivery(input: unknown): Promise<DeliveryQuote> {
  return request<DeliveryQuote>("/delivery-quote", { method: "POST", body: JSON.stringify(input) });
}

export async function placeOrder(input: unknown): Promise<any> {
  return request<any>("/orders", { method: "POST", body: JSON.stringify(input) });
}

export async function trackOrder(orderNumber: string, mobile: string): Promise<any> {
  const data = await request<any>("/track", { method: "POST", body: JSON.stringify({ order_number: orderNumber, mobile }) });
  return data.order || data;
}

export async function findVariants(codes: string[]): Promise<Map<string, { product: Product; variant: ProductVariant }>> {
  const products = await getAllProducts(1000);
  const wanted = new Set(codes);
  const found = new Map<string, { product: Product; variant: ProductVariant }>();
  for (const product of products) for (const variant of product.variants) if (wanted.has(variant.code)) found.set(variant.code, { product, variant });
  return found;
}
