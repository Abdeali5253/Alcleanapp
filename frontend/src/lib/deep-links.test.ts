import { describe, expect, it, vi } from "vitest";

vi.mock("./storefront", () => ({
  resolveStorePath: vi.fn(async (path: string) =>
    path.includes("old-product")
      ? { type: "product", handle: "surface-cleaner", variant: "SC-LEMON-1L" }
      : { type: "not_found" },
  ),
}));
import { getAllowedDeepLinkPath } from "./deep-links";

describe("deep-link allowlist", () => {
  it.each([
    "https://alclean.pk/account",
    "https://alclean.pk/account?ignored=1",
    "alclean://account",
    "com.alclean.app://account",
  ])("accepts the exact account destination: %s", async (url) => {
    await expect(getAllowedDeepLinkPath(url)).resolves.toBe("/account");
  });

  it("resolves storefront product links to a canonical product and variant", async () => {
    await expect(getAllowedDeepLinkPath("https://alclean.pk/products/old-product")).resolves.toBe(
      "/product/surface-cleaner?variant=SC-LEMON-1L",
    );
  });

  it.each([
    "http://alclean.pk/account",
    "https://evil.example/account",
    "https://alclean.pk.evil.example/account",
    "https://alclean.pk:444/account",
    "https://alclean.pk/account/extra",
    "https://alclean.pk/checkout/success",
    "alclean://checkout/success",
    "alclean://account/extra",
    "javascript:alert(1)",
    "not a url",
  ])("rejects hostile or non-allowlisted destinations: %s", async (url) => {
    await expect(getAllowedDeepLinkPath(url)).resolves.toBeNull();
  });
});
