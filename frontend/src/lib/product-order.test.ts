import { describe, expect, it } from "vitest";
import type { Product } from "../types/storefront";
import { filterAndSortProducts } from "./product-order";

const product = (title: string, price: number, inStock: boolean): Product =>
  ({
    id: title,
    handle: title.toLocaleLowerCase().replace(/\s+/g, "-"),
    title,
    price,
    priceFrom: price,
    inStock,
    discountPercent: 0,
  }) as Product;

describe("product list ordering", () => {
  it("keeps out-of-stock products visible after available products", () => {
    const products = [
      product("Unavailable Cleaner", 100, false),
      product("Available Cleaner", 900, true),
    ];

    expect(
      filterAndSortProducts(products, {
        priceRange: "all",
        stockStatus: "all",
        sortBy: "price-low",
      }).map((entry) => entry.title),
    ).toEqual(["Available Cleaner", "Unavailable Cleaner"]);
  });

  it("applies price and name controls within stock groups", () => {
    const products = [
      product("Zebra Mop", 700, true),
      product("Alpha Cleaner", 600, true),
      product("Budget Brush", 400, true),
    ];

    expect(
      filterAndSortProducts(products, {
        priceRange: "500to1000",
        stockStatus: "all",
        sortBy: "name",
      }).map((entry) => entry.title),
    ).toEqual(["Alpha Cleaner", "Zebra Mop"]);
  });
});
