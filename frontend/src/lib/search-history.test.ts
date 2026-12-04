import { beforeEach, describe, expect, it } from "vitest";
import type { Product } from "../types/storefront";
import {
  getRecentSearches,
  getRecentlyViewedProducts,
  getTopSearches,
  recordRecentlyViewedProduct,
  recordSearch,
} from "./search-history";

const values = new Map<string, string>();

beforeEach(() => {
  values.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
});

describe("search history", () => {
  it("ranks repeated customer searches above one-off searches", () => {
    recordSearch("Floor Cleaner");
    recordSearch("Mop Bucket");
    recordSearch("floor cleaner");

    expect(getTopSearches().map((entry) => [entry.query, entry.count])).toEqual([
      ["floor cleaner", 2],
      ["Mop Bucket", 1],
    ]);
    expect(getRecentSearches()[0].query).toBe("floor cleaner");
  });

  it("keeps the most recently viewed version of each product", () => {
    const product = (handle: string, title: string): Product =>
      ({
        handle,
        id: handle,
        title,
        image: `/${handle}.jpg`,
        price: 100,
        category: "cleaning",
        inStock: true,
      }) as Product;

    recordRecentlyViewedProduct(product("floor-cleaner", "Floor Cleaner"));
    recordRecentlyViewedProduct(product("mop-bucket", "Mop Bucket"));
    recordRecentlyViewedProduct(product("floor-cleaner", "Floor Cleaner 2"));

    expect(getRecentlyViewedProducts().map((entry) => entry.handle)).toEqual([
      "floor-cleaner",
      "mop-bucket",
    ]);
    expect(getRecentlyViewedProducts()[0].title).toBe("Floor Cleaner 2");
  });
});
