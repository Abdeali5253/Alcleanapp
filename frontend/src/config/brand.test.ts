// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

describe("storefront branding", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("keeps Alclean as the backward-compatible default", async () => {
    vi.stubEnv("VITE_STOREFRONT_SITE", "alclean");
    const { brand } = await import("./brand");
    expect(brand.code).toBe("alclean");
    expect(brand.palette.primary).toBe("#6DB33F");
  });

  it("loads the Albizco site identity and website palette", async () => {
    vi.stubEnv("VITE_STOREFRONT_SITE", "albizco");
    const { applyBrandToDocument, brand, brandStorageKey } = await import("./brand");
    applyBrandToDocument();
    expect(brand.code).toBe("albizco");
    expect(brand.domain).toBe("albizco.com");
    expect(brand.palette).toMatchObject({ primary: "#C8262F", primaryDark: "#A51C24", navy: "#1A1F4B" });
    expect(brandStorageKey("erp_cart_v1")).toBe("albizco_erp_cart_v1");
    expect(document.documentElement.style.getPropertyValue("--brand-primary")).toBe("#C8262F");
  });

  it("selects Albizco from the build mode without requiring an env file", async () => {
    vi.stubEnv("VITE_STOREFRONT_SITE", "");
    vi.stubEnv("MODE", "albizco");
    const { brand } = await import("./brand");
    expect(brand.code).toBe("albizco");
  });
});
