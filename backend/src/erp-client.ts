import fetch, { HeadersInit } from "node-fetch";

export type AppPlatform = "ios" | "android" | "web";
export type StorefrontSite = "alclean" | "albizco";

export interface ErpRequestOptions {
  site: StorefrontSite;
  platform: AppPlatform;
  method?: "GET" | "POST";
  body?: unknown;
  query?: URLSearchParams;
  customerToken?: string;
  ifNoneMatch?: string;
}

export interface ErpResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

function configurationError(message: string): Error & { status: number; code: string } {
  const error = new Error(message) as Error & { status: number; code: string };
  error.status = 503;
  error.code = "site_not_configured";
  return error;
}

function baseUrl(site: StorefrontSite): string {
  const configured =
    (site === "albizco" ? process.env.ALBIZCO_ERP_API_BASE_URL : process.env.ALCLEAN_ERP_API_BASE_URL)?.trim() ||
    process.env.ERP_API_BASE_URL?.trim() ||
    process.env.ALCLEAN_ERP_API_BASE_URL?.trim();
  if (!configured) throw configurationError(`ERP base URL for ${site} is not configured`);
  return configured.endsWith("/") ? configured : `${configured}/`;
}

function keyForSiteAndPlatform(site: StorefrontSite, platform: AppPlatform): string {
  const prefix = site === "albizco" ? "ALBIZCO" : "ALCLEAN";
  const key =
    platform === "ios"
      ? process.env[`${prefix}_ERP_IOS_KEY`]
      : platform === "android"
        ? process.env[`${prefix}_ERP_ANDROID_KEY`]
        : process.env[`${prefix}_ERP_TEST_KEY`] || process.env[`${prefix}_ERP_ANDROID_KEY`];
  if (!key?.trim()) throw configurationError(`ERP key for ${site}/${platform} is not configured`);
  return key.trim();
}

export function isErpConfigured(site: StorefrontSite = "alclean"): boolean {
  const prefix = site === "albizco" ? "ALBIZCO" : "ALCLEAN";
  return Boolean(
    (process.env[`${prefix}_ERP_API_BASE_URL`]?.trim() ||
      process.env.ERP_API_BASE_URL?.trim() ||
      process.env.ALCLEAN_ERP_API_BASE_URL?.trim()) &&
      process.env[`${prefix}_ERP_IOS_KEY`]?.trim() &&
      process.env[`${prefix}_ERP_ANDROID_KEY`]?.trim(),
  );
}

export function parseStorefrontSite(value: unknown): StorefrontSite | null {
  // No header keeps every released Alclean client backward compatible.
  if (value === undefined || value === null || value === "" || value === "alclean") return "alclean";
  if (value === "albizco") return "albizco";
  return null;
}

export function parsePlatform(value: unknown): AppPlatform | null {
  if (value === "ios" || value === "android") return value;
  if (process.env.NODE_ENV !== "production" && value === "web") return "web";
  return null;
}

function safePath(path: string): string {
  const normalized = path.replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\\")) {
    throw new Error("Invalid ERP route");
  }
  return normalized;
}

export async function erpRequest(
  path: string,
  options: ErpRequestOptions,
): Promise<ErpResponse> {
  const url = new URL(safePath(path), baseUrl(options.site));
  if (options.query) {
    options.query.forEach((value, key) => url.searchParams.append(key, value));
  }

  const headers: HeadersInit = {
    Accept: "application/json",
    Authorization: `Bearer ${keyForSiteAndPlatform(options.site, options.platform)}`,
  };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.ifNoneMatch) headers["If-None-Match"] = options.ifNoneMatch;

  let body = options.body;
  if (options.customerToken) {
    const input = body && typeof body === "object" ? body : {};
    body = { ...(input as Record<string, unknown>), token: options.customerToken };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(url, {
      method: options.method || "GET",
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const text = response.status === 304 ? "" : await response.text();
    let payload: unknown = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = { ok: false, error: "bad_upstream_response", message: "The ERP returned invalid JSON" };
      }
    }
    return {
      status: response.status,
      headers: {
        etag: response.headers.get("etag") || "",
        "cache-control": response.headers.get("cache-control") || "",
      },
      body: payload,
    };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      const timeoutError = new Error("ERP request timed out") as Error & { status?: number; code?: string };
      timeoutError.status = 504;
      timeoutError.code = "upstream_timeout";
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
