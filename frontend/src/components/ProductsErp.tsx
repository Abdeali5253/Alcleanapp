import { useEffect, useMemo, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { cartService } from "../lib/cart";
import { getAllProducts, getCollections, getProductsByCollection, searchProducts } from "../lib/storefront";
import { wishlistService } from "../lib/wishlist";
import type { Product, StoreCollection } from "../types/storefront";
import { ProductCard } from "./ProductCard";
import { ProductGrid } from "./ProductGrid";
import { QuickViewModal } from "./QuickViewModal";
import { UnifiedHeader } from "./UnifiedHeader";
import { brand } from "../config/brand";

export function ProductsErp() {
  const [params, setParams] = useSearchParams();
  const [collections, setCollections] = useState<StoreCollection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(params.get("search") || "");
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [quantity, setQuantity] = useState(1);
  const activeCollection = params.get("collection") || params.get("subcategory") || params.get("category") || "all";

  useEffect(() => wishlistService.subscribe(setWishlist), []);
  useEffect(() => { getCollections().then(setCollections).catch(() => toast.error("Could not load collections")); }, []);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const load = query.trim()
        ? searchProducts(query.trim(), 500)
      : activeCollection === "all"
        ? getAllProducts(500)
        : getProductsByCollection(activeCollection, 500).catch(() => getAllProducts(500).then((all) => all.filter((product) => product.collections.includes(activeCollection))));
    load.then((result) => { if (!cancelled) setProducts(result); }).catch(() => { if (!cancelled) toast.error("Could not load products"); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [activeCollection, query]);

  const visibleCollections = useMemo(() => collections.filter((collection) => !collection.parent && (collection.products || 0) > 0).slice(0, 12), [collections]);
  const submitSearch = (event: React.FormEvent) => { event.preventDefault(); setParams(query.trim() ? { search: query.trim() } : {}); };
  const add = (product: Product, qty: number) => { try { cartService.addToCart(product, qty); toast.success(`${product.title} added to cart`); } catch (error: any) { toast.error(error?.message || "Choose product options"); } };

  return (
    <div className="min-h-screen bg-gray-50 pb-24"><UnifiedHeader/><main className="mx-auto max-w-7xl px-4 py-6"><div className="mb-5"><h1 className="text-2xl font-bold text-gray-900">All products</h1><p className="text-sm text-gray-500">{brand.code === "albizco" ? "Corporate gifts and promotional products with every option in one place" : "Chemicals and equipment with every size and option in one place"}</p></div><form onSubmit={submitSearch} className="relative mb-5"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={19}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products or product codes" className="h-12 w-full rounded-2xl border bg-white pl-11 pr-4 outline-none focus:border-[var(--brand-primary)]"/></form><div className="mb-6 flex gap-2 overflow-x-auto pb-2"><button onClick={() => setParams({})} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${activeCollection === "all" && !query ? "bg-[var(--brand-primary)] text-white" : "border bg-white text-gray-700"}`}>All</button>{visibleCollections.map((collection) => <button key={collection.handle} onClick={() => { setQuery(""); setParams({ collection: collection.handle }); }} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${activeCollection === collection.handle ? "bg-[var(--brand-primary)] text-white" : "border bg-white text-gray-700"}`}>{collection.title}</button>)}</div>{loading ? <div className="py-20 text-center"><Loader2 className="mx-auto animate-spin text-[var(--brand-primary)]"/><p className="mt-3 text-gray-500">Loading current catalogueâ€¦</p></div> : products.length ? <ProductGrid>{products.map((product) => <ProductCard key={product.handle} product={product} onAddToCart={add} onQuickView={(entry) => { setQuickView(entry); setQuantity(1); }} isInWishlist={wishlist.includes(product.handle)} onToggleWishlist={(handle) => wishlistService.toggleWishlist(handle)}/>)}</ProductGrid> : <div className="rounded-2xl bg-white py-16 text-center text-gray-500">No products found.</div>}</main><QuickViewModal product={quickView} onClose={() => setQuickView(null)} quantity={quantity} onQuantityChange={setQuantity} onAddToCart={add}/></div>
  );
}
