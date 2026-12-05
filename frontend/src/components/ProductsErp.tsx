import { useEffect, useMemo, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { brand } from "../config/brand";
import { cartService } from "../lib/cart";
import { filterAndSortProducts } from "../lib/product-order";
import { recordSearch } from "../lib/search-history";
import {
  getAllProducts,
  getCollections,
  getProductsByCollection,
  searchProducts,
} from "../lib/storefront";
import { wishlistService } from "../lib/wishlist";
import type { Product, StoreCollection } from "../types/storefront";
import { ProductCard } from "./ProductCard";
import { ProductCardSkeleton } from "./ProductCardSkeleton";
import { ProductGrid } from "./ProductGrid";
import { QuickFilters, defaultFilters, type FilterState } from "./QuickFilters";
import { QuickViewModal } from "./QuickViewModal";
import { UnifiedHeader } from "./UnifiedHeader";

export function ProductsErp() {
  const [params, setParams] = useSearchParams();
  const [collections, setCollections] = useState<StoreCollection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(params.get("search") || "");
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const activeCollection =
    params.get("collection") || params.get("subcategory") || params.get("category") || "all";
  const submittedQuery = params.get("search")?.trim() || "";

  useEffect(() => wishlistService.subscribe(setWishlist), []);
  useEffect(() => {
    getCollections()
      .then(setCollections)
      .catch(() => toast.error("Could not load collections"));
  }, []);
  useEffect(() => setQuery(submittedQuery), [submittedQuery]);

  useEffect(() => {
    const nextQuery = query.trim();
    if (nextQuery === submittedQuery) return;

    const timer = window.setTimeout(() => {
      if (nextQuery) recordSearch(nextQuery);
      setParams(nextQuery ? { search: nextQuery } : {}, { replace: true });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [query, setParams, submittedQuery]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const showProgress = (result: Product[]) => {
      if (!cancelled) setProducts(result);
    };
    const load = submittedQuery
      ? searchProducts(submittedQuery, 500, showProgress)
      : activeCollection === "all"
        ? getAllProducts(500, showProgress)
        : getProductsByCollection(activeCollection, 500, showProgress).catch(() =>
            getAllProducts(500, (all) =>
              showProgress(
                all.filter((product) => product.collections.includes(activeCollection)),
              ),
            ).then((all) =>
              all.filter((product) => product.collections.includes(activeCollection)),
            ),
          );

    load
      .then((result) => {
        if (!cancelled) setProducts(result);
      })
      .catch(() => {
        if (!cancelled) toast.error("Could not load products");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCollection, submittedQuery]);

  const visibleCollections = useMemo(() => {
    const byHandle = new Map(collections.map((collection) => [collection.handle, collection]));
    const preferred = brand.featuredCollections.map(
      (collection): StoreCollection =>
        byHandle.get(collection.handle) || {
          handle: collection.handle,
          title: collection.title,
          url: `/collections/${collection.handle}`,
        },
    );
    const remaining = collections.filter(
      (collection) =>
        !collection.parent &&
        (collection.products || 0) > 0 &&
        !preferred.some((item) => item.handle === collection.handle),
    );
    return [...preferred, ...remaining].slice(0, 12);
  }, [collections]);

  const visibleProducts = useMemo(
    () => filterAndSortProducts(products, filters),
    [filters, products],
  );

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const nextQuery = query.trim();
    if (nextQuery) recordSearch(nextQuery);
    setParams(nextQuery ? { search: nextQuery } : {}, { replace: true });
  };

  const add = (product: Product, qty: number) => {
    try {
      cartService.addToCart(product, qty);
      toast.success(`${product.title} added to cart`);
    } catch (error: any) {
      toast.error(error?.message || "Choose product options");
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <UnifiedHeader />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-gray-900">All products</h1>
          <p className="text-sm text-gray-500">
            {brand.code === "albizco"
              ? "Corporate gifts and promotional products with every option in one place"
              : "Chemicals and equipment with every size and option in one place"}
          </p>
        </div>

        <form onSubmit={submitSearch} className="relative mb-5">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            size={19}
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search products or product codes"
            aria-label="Search products or product codes"
            autoComplete="off"
            className="h-12 w-full rounded-2xl border bg-white pl-11 pr-4 outline-none focus:border-[var(--brand-primary)]"
          />
        </form>

        <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setParams({});
            }}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${
              activeCollection === "all" && !submittedQuery
                ? "bg-[var(--brand-primary)] text-white"
                : "border bg-white text-gray-700"
            }`}
          >
            All
          </button>
          {visibleCollections.map((collection) => (
            <button
              type="button"
              key={collection.handle}
              onClick={() => {
                setQuery("");
                setParams({ collection: collection.handle });
              }}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${
                activeCollection === collection.handle
                  ? "bg-[var(--brand-primary)] text-white"
                  : "border bg-white text-gray-700"
              }`}
            >
              {collection.title}
            </button>
          ))}
        </div>

        <QuickFilters
          currentFilters={filters}
          onFilterChange={setFilters}
          productCount={visibleProducts.length}
        />

        {products.length > 0 && (
          <p className="mb-4 flex items-center gap-2 text-xs text-gray-500" aria-live="polite">
            {loading && <Loader2 className="animate-spin text-[var(--brand-primary)]" size={14} />}
            Showing {visibleProducts.length} products. Out-of-stock items remain searchable and appear last.
          </p>
        )}

        {visibleProducts.length || loading ? (
          <ProductGrid>
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.handle || product.id}
                product={product}
                onAddToCart={add}
                onQuickView={(entry) => {
                  setQuickView(entry);
                  setQuantity(1);
                }}
                isInWishlist={wishlist.includes(product.handle)}
                onToggleWishlist={(handle) => wishlistService.toggleWishlist(handle)}
              />
            ))}
            {loading &&
              Array.from({ length: visibleProducts.length ? 4 : 8 }, (_, index) => (
                <ProductCardSkeleton key={`product-skeleton-${index}`} />
              ))}
          </ProductGrid>
        ) : (
          <div className="rounded-2xl bg-white py-16 text-center text-gray-500">
            No products found. Try another price range or category.
          </div>
        )}
      </main>

      <QuickViewModal
        product={quickView}
        onClose={() => setQuickView(null)}
        quantity={quantity}
        onQuantityChange={setQuantity}
        onAddToCart={add}
      />
    </div>
  );
}
