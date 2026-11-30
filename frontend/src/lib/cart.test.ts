// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { mapProduct } from "./storefront";

describe("ERP cart", () => {
  beforeEach(() => { localStorage.clear(); vi.resetModules(); });

  it("stores different variants of the same product as different lines", async () => {
    const { cartService } = await import("./cart");
    const product = mapProduct({ handle: "surface-cleaner", title: "Surface Cleaner", available: true, options: [{ name: "Size", values: ["1L", "5L"] }], variants: [
      { code: "SC-1L", title: "1L", option1: "1L", price: 500, available: true, available_qty: 10 },
      { code: "SC-5L", title: "5L", option1: "5L", price: 2000, available: true, available_qty: 3 },
    ] });
    cartService.addToCart(product, 2, product.variants[0]);
    cartService.addToCart(product, 1, product.variants[1]);
    expect(cartService.getItems()).toHaveLength(2);
    expect(cartService.getTotal()).toBe(3000);
  });

  it("clears incompatible legacy storage exactly once and schedules a notice", async () => {
    localStorage.setItem("alclean_cart", "legacy");
    localStorage.setItem("alclean_wishlist_customer", "legacy");
    await import("./cart");
    expect(localStorage.getItem("alclean_cart")).toBeNull();
    expect(localStorage.getItem("alclean_wishlist_customer")).toBeNull();
    expect(localStorage.getItem("alclean_legacy_reset_notice")).toBe("pending");
    expect(localStorage.getItem("alclean_erp_storage_migrated_v1")).toBe("complete");
  });
});
