import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
vi.mock("node-fetch", () => ({ default: fetchMock }));

const { default: storefrontRouter } = await import("./routes/storefront.js");

function response(status: number, body: unknown, headers: Record<string, string> = {}) {
  return {
    status,
    text: vi.fn().mockResolvedValue(status === 304 ? "" : JSON.stringify(body)),
    headers: { get: (name: string) => headers[name.toLowerCase()] || null },
  };
}

describe("ERP storefront proxy", () => {
  const app = express();
  app.use(express.json());
  app.use("/api/storefront/v1", storefrontRouter);
  app.use((error: any, _req: any, res: any, _next: any) => res.status(error.status || 500).json({ error: error.code || error.message }));

  beforeEach(() => {
    fetchMock.mockReset();
    process.env.NODE_ENV = "test";
    process.env.ALCLEAN_ERP_API_BASE_URL = "https://erp.example/api/v1/";
    process.env.ALCLEAN_ERP_IOS_KEY = "ios-secret";
    process.env.ALCLEAN_ERP_ANDROID_KEY = "android-secret";
    process.env.ALCLEAN_ERP_TEST_KEY = "test-secret";
    process.env.ALBIZCO_ERP_API_BASE_URL = "https://albizco-erp.example/api/v1/";
    process.env.ALBIZCO_ERP_IOS_KEY = "albizco-ios-secret";
    process.env.ALBIZCO_ERP_ANDROID_KEY = "albizco-android-secret";
    process.env.ALBIZCO_ERP_TEST_KEY = "albizco-test-secret";
  });

  it("selects the private key from the validated native platform", async () => {
    fetchMock.mockResolvedValue(response(200, { ok: true, site: { code: "alclean" } }, { etag: '"site-1"', "cache-control": "private, max-age=300" }));
    const result = await request(app).get("/api/storefront/v1/site").set("X-Alclean-Platform", "android");
    expect(result.status).toBe(200);
    expect(result.headers.etag).toBe('"site-1"');
    expect(fetchMock).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({ headers: expect.objectContaining({ Authorization: "Bearer android-secret" }) }));
  });

  it("translates the customer bearer token into the ERP account body", async () => {
    fetchMock.mockResolvedValue(response(200, { ok: true, customer: { mobile: "+923001234567" } }));
    const result = await request(app).get("/api/storefront/v1/account").set("X-Alclean-Platform", "ios").set("Authorization", "Bearer customer-token");
    expect(result.status).toBe(200);
    const init = fetchMock.mock.calls[0][1];
    expect(init.headers.Authorization).toBe("Bearer ios-secret");
    expect(JSON.parse(init.body)).toEqual({ token: "customer-token" });
  });

  it("rejects missing or unsupported platform values before contacting ERP", async () => {
    const result = await request(app).get("/api/storefront/v1/products");
    expect(result.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("selects Albizco credentials only when the Albizco site is requested", async () => {
    fetchMock.mockResolvedValue(response(200, { ok: true, site: { code: "albizco" } }));
    const result = await request(app)
      .get("/api/storefront/v1/site")
      .set("X-Storefront-Site", "albizco")
      .set("X-App-Platform", "ios");

    expect(result.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.toString()).toBe("https://albizco-erp.example/api/v1/site");
    expect(init.headers.Authorization).toBe("Bearer albizco-ios-secret");
  });

  it("forwards Albizco quotation requests without exposing the ERP key", async () => {
    fetchMock.mockResolvedValue(response(201, { ok: true, reference: "Q-1045" }));
    const quotation = {
      company: "ABC Traders",
      contact_person: "Sara",
      mobile: "03006262621",
      city: "Karachi",
      message: "Need logo printing",
      request_id: "app-7f3a9c",
    };
    const result = await request(app)
      .post("/api/storefront/v1/quotations")
      .set("X-Storefront-Site", "albizco")
      .set("X-App-Platform", "android")
      .send(quotation);

    expect(result.status).toBe(201);
    expect(result.body.reference).toBe("Q-1045");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url.toString()).toBe("https://albizco-erp.example/api/v1/quotations");
    expect(init.headers.Authorization).toBe("Bearer albizco-android-secret");
    expect(JSON.parse(init.body)).toEqual(quotation);
  });

  it("rejects invalid storefronts before contacting ERP", async () => {
    const result = await request(app)
      .get("/api/storefront/v1/products")
      .set("X-App-Platform", "android")
      .set("X-Storefront-Site", "unknown");
    expect(result.status).toBe(400);
    expect(result.body.error).toBe("bad_site");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails closed when a configured key belongs to the wrong storefront", async () => {
    fetchMock.mockResolvedValue(response(200, { ok: true, site: { code: "alclean" } }));
    const result = await request(app)
      .get("/api/storefront/v1/site")
      .set("X-Storefront-Site", "albizco")
      .set("X-App-Platform", "android");
    expect(result.status).toBe(502);
    expect(result.body.error).toBe("site_key_mismatch");
  });

  it("returns a service-unavailable error when Albizco credentials are absent", async () => {
    delete process.env.ALBIZCO_ERP_IOS_KEY;
    delete process.env.ALBIZCO_ERP_ANDROID_KEY;
    const result = await request(app)
      .get("/api/storefront/v1/products")
      .set("X-Storefront-Site", "albizco")
      .set("X-App-Platform", "android");
    expect(result.status).toBe(503);
    expect(result.body.error).toBe("site_not_configured");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not expose order lookup by sequential order number", async () => {
    const result = await request(app)
      .get("/api/storefront/v1/orders/21612")
      .set("X-Storefront-Site", "albizco")
      .set("X-App-Platform", "android");
    expect(result.status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
