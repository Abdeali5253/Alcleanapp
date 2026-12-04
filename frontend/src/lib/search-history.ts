import { brandStorageKey } from "../config/brand";
import type { Product } from "../types/storefront";

export interface SearchHistoryEntry {
  query: string;
  count: number;
  lastUsed: number;
}

export interface RecentlyViewedProduct {
  handle: string;
  title: string;
  image: string;
  price: number;
  category: string;
  inStock: boolean;
  viewedAt: number;
}

const recentSearchesKey = brandStorageKey("recent_searches");
const recentlyViewedKey = brandStorageKey("recently_viewed_products");

function readJson(key: string): unknown {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Search personalization is optional when storage is unavailable or full.
  }
}

export function getRecentSearches(): SearchHistoryEntry[] {
  const stored = readJson(recentSearchesKey);
  if (!Array.isArray(stored)) return [];

  // Migrate the previous string-only format without losing customer history.
  const now = Date.now();
  return stored
    .map((entry, index): SearchHistoryEntry | null => {
      if (typeof entry === "string" && entry.trim()) {
        return { query: entry.trim(), count: 1, lastUsed: now - index };
      }
      if (!entry || typeof entry !== "object") return null;
      const candidate = entry as Partial<SearchHistoryEntry>;
      if (typeof candidate.query !== "string" || !candidate.query.trim()) return null;
      return {
        query: candidate.query.trim(),
        count: Math.max(1, Number(candidate.count) || 1),
        lastUsed: Number(candidate.lastUsed) || now - index,
      };
    })
    .filter((entry): entry is SearchHistoryEntry => Boolean(entry))
    .sort((a, b) => b.lastUsed - a.lastUsed)
    .slice(0, 8);
}

export function recordSearch(query: string): SearchHistoryEntry[] {
  const normalized = query.trim().replace(/\s+/g, " ");
  if (!normalized) return getRecentSearches();

  const entries = getRecentSearches();
  const previous = entries.find(
    (entry) => entry.query.toLocaleLowerCase() === normalized.toLocaleLowerCase(),
  );
  const updated = [
    {
      query: normalized,
      count: (previous?.count || 0) + 1,
      lastUsed: Date.now(),
    },
    ...entries.filter(
      (entry) => entry.query.toLocaleLowerCase() !== normalized.toLocaleLowerCase(),
    ),
  ].slice(0, 8);
  writeJson(recentSearchesKey, updated);
  return updated;
}

export function getTopSearches(limit = 5): SearchHistoryEntry[] {
  return [...getRecentSearches()]
    .sort((a, b) => b.count - a.count || b.lastUsed - a.lastUsed)
    .slice(0, limit);
}

export function getRecentlyViewedProducts(): RecentlyViewedProduct[] {
  const stored = readJson(recentlyViewedKey);
  if (!Array.isArray(stored)) return [];

  return stored
    .filter((entry): entry is RecentlyViewedProduct =>
      Boolean(
        entry &&
          typeof entry === "object" &&
          typeof entry.handle === "string" &&
          typeof entry.title === "string",
      ),
    )
    .sort((a, b) => (Number(b.viewedAt) || 0) - (Number(a.viewedAt) || 0))
    .slice(0, 6);
}

export function recordRecentlyViewedProduct(product: Product): RecentlyViewedProduct[] {
  const handle = product.handle || product.id;
  if (!handle) return getRecentlyViewedProducts();

  const entry: RecentlyViewedProduct = {
    handle,
    title: product.title,
    image: product.image,
    price: product.price,
    category: product.category,
    inStock: product.inStock,
    viewedAt: Date.now(),
  };
  const updated = [
    entry,
    ...getRecentlyViewedProducts().filter(
      (candidate) => candidate.handle.toLocaleLowerCase() !== handle.toLocaleLowerCase(),
    ),
  ].slice(0, 6);
  writeJson(recentlyViewedKey, updated);
  return updated;
}
