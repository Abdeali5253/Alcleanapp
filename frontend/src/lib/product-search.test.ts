import { describe, expect, it } from "vitest";
import type { Product } from "../types/storefront";
import { mergeProductSearchResults, rankProductsByQuery } from "./product-search";

const product = (title: string, description = "", sku = ""): Product =>
  ({
    id: title,
    handle: title.toLocaleLowerCase().replace(/\s+/g, "-"),
    title,
    description,
    sku,
    variantId: sku,
    variants: [],
    collections: [],
    tags: [],
    category: "all",
    subcategory: "",
    productType: "",
    inStock: true,
  }) as unknown as Product;

describe("catalogue search ranking", () => {
  const catalogue = [
    product("2335 - Flat Mop Head", "Suitable for hard surfaces"),
    product("Surface Cleaner Lemon 1L", "Daily floor cleaner", "SC-LEMON-1L"),
    product("Carpet Cleaning Brush"),
  ];

  it("puts title matches before incidental description matches", () => {
    expect(rankProductsByQuery(catalogue, "surface").map((entry) => entry.title)).toEqual([
      "Surface Cleaner Lemon 1L",
      "2335 - Flat Mop Head",
    ]);
  });

  it("tolerates a one-character product-name typo", () => {
    expect(rankProductsByQuery(catalogue, "surface cleamer")[0]?.title).toBe(
      "Surface Cleaner Lemon 1L",
    );
  });

  it("matches product codes", () => {
    expect(rankProductsByQuery(catalogue, "SC-LEMON")[0]?.title).toBe(
      "Surface Cleaner Lemon 1L",
    );
  });

  it("matches dishwash and dish wash as the same phrase", () => {
    expect(rankProductsByQuery([product("Dish Wash (DW)")], "dishwash")[0]?.title).toBe(
      "Dish Wash (DW)",
    );
  });

  it("keeps semantic matches returned by the storefront endpoint", () => {
    const semanticResult = product("Basic Kitchen Care Bundle");
    expect(
      mergeProductSearchResults(catalogue, [semanticResult], "Dishwash Liquid", 20).map(
        (entry) => entry.title,
      ),
    ).toContain("Basic Kitchen Care Bundle");
  });
});
