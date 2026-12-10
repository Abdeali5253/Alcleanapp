import { describe, expect, it } from "vitest";
import type { Product } from "../types/storefront";
import {
  mergeCartRecommendations,
  relatedCollectionHandles,
} from "./cart-recommendations";

const product = (handle: string, title: string, collections: string[] = []): Product =>
  ({ id: handle, handle, title, collections, inStock: true }) as Product;

describe("cart recommendations", () => {
  it("selects specific product collections ahead of generic merchandising collections", () => {
    expect(
      relatedCollectionHandles(
        product("dish-wash-dw", "Dish Wash (DW)", [
          "cleaning-chemicals",
          "corporate",
          "dish-wash",
          "kitchen-cleaning-solution",
          "top-cleaning-chemicals",
        ]),
      ),
    ).toEqual(["dish-wash", "kitchen-cleaning-solution"]);
  });

  it("interleaves related products and excludes products already in the cart", () => {
    const dishWash = product("dish-wash", "Dish Wash");
    const mop = product("mop", "Mop");
    const sponge = product("sponge", "Kitchen Sponge");
    const gloves = product("gloves", "Dishwashing Gloves");
    const bucket = product("bucket", "Mop Bucket");
    const fallback = product("fallback", "General Bestseller");

    expect(
      mergeCartRecommendations(
        [dishWash, mop],
        [[dishWash, sponge, gloves], [mop, bucket]],
        [fallback],
        4,
      ).map((entry) => entry.handle),
    ).toEqual(["sponge", "bucket", "gloves", "fallback"]);
  });
});
