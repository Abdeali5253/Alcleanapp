import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./storefront", () => ({
  resolveStorePath: vi.fn(async () => ({ type: "not_found" })),
}));

describe("Albizco quotation deep links", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_STOREFRONT_SITE", "albizco");
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each([
    "https://albizco.com/quote",
    "https://www.albizco.com/quotation?source=website",
    "albizco://quote",
    "com.albizco.app://quotation",
  ])("opens the in-app quotation screen from %s", async (url) => {
    const { getAllowedDeepLinkPath } = await import("./deep-links");
    const expected = url.includes("source=website") ? "/quotation?source=website" : "/quotation";
    await expect(getAllowedDeepLinkPath(url)).resolves.toBe(expected);
  });
});
