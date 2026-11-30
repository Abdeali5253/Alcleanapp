import { describe, expect, it } from "vitest";
import { mapProduct } from "./storefront";

describe("ERP product mapping", () => {
  it("keeps every size and fragrance variant on one canonical product", () => {
    const product = mapProduct({
      handle: "surface-cleaner",
      title: "Surface Cleaner",
      photo: "https://example.com/main.jpg",
      price_from: 490,
      price_to: 2600,
      available: true,
      options: [
        { name: "Fragrance", values: ["Lemon", "Rose"] },
        { name: "Size", values: ["1L", "5L"] },
      ],
      variants: [
        { code: "SC-LEMON-1L", title: "Lemon / 1L", option1: "Lemon", option2: "1L", price: 490, available: true, available_qty: 4 },
        { code: "SC-ROSE-5L", title: "Rose / 5L", option1: "Rose", option2: "5L", price: 2600, available: true, available_qty: 2 },
      ],
    });
    expect(product.handle).toBe("surface-cleaner");
    expect(product.variants.map((variant) => variant.code)).toEqual(["SC-LEMON-1L", "SC-ROSE-5L"]);
    expect(product.options[1].values).toEqual(["1L", "5L"]);
    expect(product.priceFrom).toBe(490);
    expect(product.priceTo).toBe(2600);
    expect(product.quantityAvailable).toBe(4);
  });

  it("does not invent a visible stock number when the ERP hides quantities", () => {
    const product = mapProduct({ handle: "mop", title: "Mop", available: true, variants: [{ code: "MOP-1", title: "Default", price: 500, available: true, available_qty: null }] });
    expect(product.variants[0].availableQty).toBeNull();
    expect(product.inStock).toBe(true);
  });
});
