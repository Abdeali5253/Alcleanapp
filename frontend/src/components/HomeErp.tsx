import { useEffect, useState } from "react";
import { Award, BriefcaseBusiness, Car, ChevronRight, Coffee, Droplets, FlaskConical, Gift, PenLine, Shirt, Trophy, Utensils, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { brand, isAlbizco, type BrandCategory } from "../config/brand";
import { cartService } from "../lib/cart";
import { getBestSellers, getProductsByCollection } from "../lib/storefront";
import { wishlistService } from "../lib/wishlist";
import type { Product } from "../types/storefront";
import { HeroCarousel } from "./HeroCarousel";
import { ProductCard } from "./ProductCard";
import { ProductCardSkeleton } from "./ProductCardSkeleton";
import { ProductGrid } from "./ProductGrid";
import { UnifiedHeader } from "./UnifiedHeader";

const categoryIcons = {
  gift: Gift, briefcase: BriefcaseBusiness, mug: Coffee, pen: PenLine, trophy: Trophy,
  bottle: FlaskConical, chemical: FlaskConical, equipment: Wrench, kitchen: Utensils,
  car: Car, laundry: Shirt, bathroom: Droplets,
} satisfies Record<BrandCategory["icon"], typeof Award>;

function ProductSection({ title, products, loading, link }: { title: string; products: Product[]; loading: boolean; link: string }) {
  const [wishlist, setWishlist] = useState<string[]>([]);
  useEffect(() => wishlistService.subscribe(setWishlist), []);
  const add = (product: Product, quantity: number) => {
    try { cartService.addToCart(product, quantity); toast.success(`${product.title} added to cart`); }
    catch (error: any) { toast.error(error?.message || "Choose product options"); }
  };
  if (!loading && !products.length) return null;
  return <section className="py-7"><div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold text-gray-900">{title}</h2><Link to={link} className="flex items-center text-sm font-semibold text-[var(--brand-primary-dark)]">See all<ChevronRight size={17}/></Link></div><ProductGrid>{loading ? Array.from({ length: 4 }, (_, index) => <ProductCardSkeleton key={index}/>) : products.slice(0, 8).map((product) => <ProductCard key={product.handle} product={product} onAddToCart={add} onQuickView={() => undefined} isInWishlist={wishlist.includes(product.handle)} onToggleWishlist={(handle) => wishlistService.toggleWishlist(handle)}/>)}</ProductGrid></section>;
}

export function HomeErp() {
  const [best, setBest] = useState<Product[]>([]);
  const [featured, setFeatured] = useState<Record<string, Product[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getBestSellers(12),
      ...brand.featuredCollections.map(async (collection) => [collection.handle, await getProductsByCollection(collection.handle, 12).catch(() => [])] as const),
    ]).then(([bestProducts, ...collections]) => {
      setBest(bestProducts as Product[]);
      setFeatured(Object.fromEntries(collections));
    }).catch(() => toast.error("Could not load the current catalogue")).finally(() => setLoading(false));
  }, []);

  return <div className="min-h-screen bg-gray-50 pb-24"><UnifiedHeader/><HeroCarousel/><main className="mx-auto max-w-7xl px-4"><section className="py-7"><h2 className="mb-4 text-xl font-bold">{brand.homeQuestion}</h2><div className="grid grid-cols-3 gap-3 md:grid-cols-6">{brand.categories.map((category) => { const Icon = categoryIcons[category.icon]; return <Link key={category.handle} to={`/products?collection=${encodeURIComponent(category.handle)}`} className="min-w-0 rounded-2xl border bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full" style={{ backgroundColor: `${category.color}18`, color: category.color }}><Icon size={23}/></div><p className="break-words text-xs font-semibold leading-tight text-gray-800 sm:text-sm">{category.title}</p></Link>; })}</div></section><ProductSection title="Best Sellers" products={best} loading={loading} link="/products?collection=best-sellers"/>{brand.featuredCollections.map((collection) => <ProductSection key={collection.handle} title={collection.title} products={featured[collection.handle] || []} loading={loading} link={`/products?collection=${encodeURIComponent(collection.handle)}`}/>) }<section className="my-8 rounded-3xl bg-gradient-to-r from-[var(--brand-primary)] to-[var(--brand-primary-deep)] p-6 text-white"><h2 className="text-xl font-bold">{brand.homeBannerTitle}</h2><p className="mt-2 text-sm text-white/85">{brand.homeBannerText}</p>{isAlbizco && <Link to="/quotation" className="mt-5 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-bold text-[var(--brand-primary-deep)] shadow-sm">Request business quotation</Link>}</section></main></div>;
}
