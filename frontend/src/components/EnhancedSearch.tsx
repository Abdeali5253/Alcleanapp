import { useState, useEffect, useRef } from "react";
import { Search, X, TrendingUp, Clock, Tag, Eye } from "lucide-react";
import { Product } from "../types/storefront";
import { searchProducts } from "../lib/storefront";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ImageWithFallback } from "./figma/ImageWithFallback";
import { sortProductsInStockFirst } from "../lib/product-order";
import { brand, brandStorageKey } from "../config/brand";
import {
  getRecentlyViewedProducts,
  getTopSearches,
  recordSearch,
  type RecentlyViewedProduct,
  type SearchHistoryEntry,
} from "../lib/search-history";

interface EnhancedSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

const popularSearches = brand.code === "albizco" ? [
  "Corporate Gifts",
  "Promotional Mugs",
  "Water Bottles",
  "Trophies",
  "Key Chains",
  "Power Banks",
] : [
  "Floor Cleaner",
  "Mop Bucket",
  "Car Shampoo",
  "Dishwash Liquid",
  "Bathroom Cleaner",
  "Fabric Softener",
];

const cachedSearchQueryKey = brandStorageKey("cached_search_query");

export function EnhancedSearch({ isOpen, onClose }: EnhancedSearchProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [recentSearches, setRecentSearches] = useState<SearchHistoryEntry[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedProduct[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  // Refresh personalized suggestions every time the drawer opens.
  useEffect(() => {
    if (!isOpen) return;
    try {
      setRecentSearches(getTopSearches());
      setRecentlyViewed(getRecentlyViewedProducts());
    } catch (e) {
      console.error("Failed to load search state");
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const params = new URLSearchParams(location.search);
    const searchFromUrl = params.get("search");

    if (searchFromUrl) {
      setSearchQuery(searchFromUrl);
      sessionStorage.setItem(cachedSearchQueryKey, searchFromUrl);
    } else {
      setSearchQuery("");
      sessionStorage.removeItem(cachedSearchQueryKey);
    }
  }, [isOpen, location.search]);

  // Auto-focus input
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Ask the storefront search endpoint for suggestions instead of searching a
  // partial, locally cached catalogue. Debouncing avoids a request per keystroke.
  useEffect(() => {
    const query = searchQuery.trim();
    if (!isOpen || !query) {
      setFilteredProducts([]);
      setSearchError(false);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setSearchError(false);
    const timer = window.setTimeout(async () => {
      try {
        const showResults = (results: Product[]) => {
          if (!cancelled) {
            setFilteredProducts(sortProductsInStockFirst(results).slice(0, 12));
            if (results.length) setLoading(false);
          }
        };
        const results = await searchProducts(query, 12, showResults);
        if (!cancelled) setFilteredProducts(sortProductsInStockFirst(results).slice(0, 12));
      } catch (error) {
        console.error("Failed to search products:", error);
        if (!cancelled) {
          setFilteredProducts([]);
          setSearchError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [isOpen, searchQuery]);

  useEffect(() => {
    const trimmedQuery = searchQuery.trim();

    if (trimmedQuery) {
      sessionStorage.setItem(cachedSearchQueryKey, searchQuery);
    } else {
      sessionStorage.removeItem(cachedSearchQueryKey);
    }
  }, [searchQuery]);

  const saveRecentSearch = (query: string) => {
    if (!query.trim()) return;
    recordSearch(query);
    setRecentSearches(getTopSearches());
  };

  const handleSearch = (query: string) => {
    if (!query.trim()) return;
    saveRecentSearch(query);
    sessionStorage.setItem(cachedSearchQueryKey, query);
    onClose();
    navigate(`/products?search=${encodeURIComponent(query)}`);
  };

  const handleProductClick = (product: Product) => {
    if (searchQuery.trim()) saveRecentSearch(searchQuery);
    onClose();
    navigate(`/product/${encodeURIComponent(product.handle || product.id)}`);
  };

  const handleRecentlyViewedClick = (product: RecentlyViewedProduct) => {
    onClose();
    navigate(`/product/${encodeURIComponent(product.handle)}`);
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
        onClick={onClose}
      />

      {/* Search Modal */}
      <div className="fixed inset-x-0 top-0 z-50 p-4 pt-[env(safe-area-inset-top)]">
        <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl mx-auto max-h-[85vh] flex flex-col overflow-hidden">
          {/* Search Header */}
          <div className="p-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="flex-1 relative">
                <Search
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
                  size={20}
                />
                <input
                  ref={inputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && handleSearch(searchQuery)
                  }
                  placeholder="Search products, categories..."
                  className="w-full pl-12 pr-14 py-4 bg-gray-50 border-2 border-transparent rounded-2xl focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none transition-all text-base"
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  {searchQuery && (
                    <button
                      onClick={() => {
                        setSearchQuery("");
                        sessionStorage.removeItem(cachedSearchQueryKey);
                      }}
                      className="p-2 hover:bg-gray-200 rounded-xl text-gray-400"
                    >
                      <X size={18} />
                    </button>
                  )}
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-3 hover:bg-gray-100 rounded-xl transition-colors text-gray-500"
              >
                <X size={24} />
              </button>
            </div>
          </div>

          {/* Results */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-8 text-center">
                <div className="w-8 h-8 border-4 border-[var(--brand-primary)] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-gray-500">Loading products...</p>
              </div>
            ) : !searchQuery.trim() ? (
              <div className="p-4 space-y-6">
                {/* Recent Searches */}
                {recentSearches.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 text-gray-600 mb-3">
                      <Clock size={16} />
                      <span className="font-medium">Your Top Searches</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {recentSearches.map((search) => (
                        <button
                          key={search.query.toLocaleLowerCase()}
                          onClick={() => {
                            setSearchQuery(search.query);
                            handleSearch(search.query);
                          }}
                          className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-full text-sm text-gray-700 transition-colors"
                        >
                          {search.query}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Recently Viewed */}
                {recentlyViewed.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 text-gray-600 mb-3">
                      <Eye size={16} />
                      <span className="font-medium">Recently Viewed</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {recentlyViewed.map((product) => (
                        <button
                          key={product.handle}
                          onClick={() => handleRecentlyViewedClick(product)}
                          className="overflow-hidden rounded-xl border border-gray-200 bg-white text-left transition-colors hover:border-[var(--brand-primary)]"
                        >
                          <div className="aspect-square bg-gray-50">
                            <ImageWithFallback
                              src={product.image}
                              alt={product.title}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="p-2">
                            <p className="line-clamp-1 text-xs font-medium text-gray-800">
                              {product.title}
                            </p>
                            <p className="mt-1 text-xs font-bold text-[var(--brand-primary)]">
                              Rs.{Number(product.price || 0).toLocaleString()}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Popular Searches */}
                <div>
                  <div className="flex items-center gap-2 text-gray-600 mb-3">
                    <TrendingUp size={16} />
                    <span className="font-medium">Popular Searches</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {popularSearches.map((search, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          setSearchQuery(search);
                          handleSearch(search);
                        }}
                        className="px-4 py-2 bg-[var(--brand-primary)]/10 hover:bg-[var(--brand-primary)]/20 rounded-full text-sm text-[var(--brand-primary)] font-medium transition-colors"
                      >
                        {search}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Categories */}
                <div>
                  <div className="flex items-center gap-2 text-gray-600 mb-3">
                    <Tag size={16} />
                    <span className="font-medium">Shop by Category</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {brand.categories.slice(0, 4).map((cat) => (
                      <Link
                        key={cat.handle}
                        to={`/products?category=${encodeURIComponent(cat.handle)}`}
                        onClick={onClose}
                        className="px-4 py-3 bg-white border border-gray-200 hover:border-[var(--brand-primary)] rounded-xl text-sm text-gray-700 text-center transition-colors"
                      >
                        {cat.title}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            ) : searchError ? (
              <div className="p-8 text-center">
                <Search size={48} className="mx-auto mb-4 text-gray-300" />
                <p className="font-medium text-gray-600">Search is temporarily unavailable</p>
                <p className="mt-2 text-sm text-gray-400">Please check your connection and try again</p>
                <button
                  onClick={() => handleSearch(searchQuery)}
                  className="mt-4 rounded-xl bg-[var(--brand-primary)] px-5 py-3 text-sm font-medium text-white"
                >
                  Search on products page
                </button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="p-8 text-center">
                <Search size={48} className="mx-auto mb-4 text-gray-300" />
                <p className="text-gray-600 font-medium">
                  No products found for "{searchQuery}"
                </p>
                <p className="text-gray-400 text-sm mt-2">
                  Try different keywords or browse categories
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {filteredProducts.map((product) => (
                  <button
                    key={product.id}
                    onClick={() => handleProductClick(product)}
                    className="flex items-center gap-4 p-4 hover:bg-gray-50 transition-colors w-full text-left"
                  >
                    <div className="relative w-16 h-16 bg-gray-100 rounded-xl flex-shrink-0 overflow-hidden">
                      <ImageWithFallback
                        src={product.image}
                        alt={product.title}
                        className="w-full h-full object-cover"
                      />
                      {!product.inStock && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <span className="text-white text-[10px] font-medium">
                            Out of Stock
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-gray-900 font-medium line-clamp-1">
                        {product.title}
                      </h3>
                      <p className="text-gray-400 text-xs mb-1">
                        {product.category}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className="text-[var(--brand-primary)] font-bold">
                          Rs.{product.price.toLocaleString()}
                        </span>
                        {product.onSale && product.originalPrice && (
                          <span className="text-gray-300 line-through text-sm">
                            Rs.{product.originalPrice.toLocaleString()}
                          </span>
                        )}
                        {product.onSale && (
                          <span className="text-xs bg-red-100 text-red-600 px-2 py-0.5 rounded-full">
                            -{product.discountPercent}%
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))}

                {/* Search All Results Button */}
                <div className="p-4">
                  <button
                    onClick={() => handleSearch(searchQuery)}
                    className="w-full py-3 bg-[var(--brand-primary)] text-white rounded-xl font-medium hover:bg-[var(--brand-primary-dark)] transition-colors"
                  >
                    View all results for "{searchQuery}"
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
