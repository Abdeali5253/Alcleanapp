import { Product } from "../types/storefront";

export interface ProductListFilters {
  priceRange: "all" | "under500" | "500to1000" | "1000to5000" | "over5000";
  stockStatus: "all" | "instock" | "outofstock";
  sortBy: "featured" | "price-low" | "price-high" | "name" | "discount";
}

export function sortProductsInStockFirst(products: Product[]): Product[] {
  return [...products].sort((a, b) => {
    if (a.inStock === b.inStock) {
      return 0;
    }

    return a.inStock ? -1 : 1;
  });
}

export function filterAndSortProducts(
  products: Product[],
  filters: ProductListFilters,
): Product[] {
  const filtered = products.filter((product) => {
    const price = product.priceFrom ?? product.price;
    const matchesPrice = (() => {
      switch (filters.priceRange) {
        case "under500":
          return price < 500;
        case "500to1000":
          return price >= 500 && price <= 1000;
        case "1000to5000":
          return price >= 1000 && price <= 5000;
        case "over5000":
          return price > 5000;
        default:
          return true;
      }
    })();
    const matchesStock =
      filters.stockStatus === "all" ||
      (filters.stockStatus === "instock" && product.inStock) ||
      (filters.stockStatus === "outofstock" && !product.inStock);
    return matchesPrice && matchesStock;
  });

  const sorted = [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case "price-low":
        return (a.priceFrom ?? a.price) - (b.priceFrom ?? b.price);
      case "price-high":
        return (b.priceFrom ?? b.price) - (a.priceFrom ?? a.price);
      case "name":
        return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
      case "discount":
        return b.discountPercent - a.discountPercent;
      default:
        return 0;
    }
  });

  // Availability is the primary ordering rule for every sort mode. Products
  // that may be restocked remain visible, but never displace available items.
  return sortProductsInStockFirst(sorted);
}
