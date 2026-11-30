import { resolveStorePath } from "./storefront";
import { brand } from "../config/brand";

export async function getAllowedDeepLinkPath(rawUrl: string): Promise<string | null> {
  try {
    const url = new URL(rawUrl);
    const protocol = url.protocol.toLowerCase();
    if (protocol === `${brand.scheme}:` || protocol === `${brand.appId}:`) {
      const path = url.host ? `/${url.host}${url.pathname}` : url.pathname;
      if (brand.code === "albizco" && ["/quote", "/quotation"].includes(path)) return `/quotation${url.search}`;
      return ["/account", "/tracking", "/products", "/cart"].includes(path) || path.startsWith("/product/") ? `${path}${url.search}` : null;
    }
    const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    if (protocol !== "https:" || hostname !== brand.domain || url.port || url.username || url.password) return null;
    if (brand.code === "albizco" && ["/quote", "/quotation"].includes(url.pathname)) return `/quotation${url.search}`;
    if (["/account", "/tracking", "/cart"].includes(url.pathname)) return url.pathname;
    let path = `${url.pathname}${url.search}`;
    for (let redirect = 0; redirect < 5; redirect += 1) {
      const resolved = await resolveStorePath(path);
      if (resolved?.type === "product" && resolved.handle) {
        return `/product/${encodeURIComponent(resolved.handle)}${resolved.variant ? `?variant=${encodeURIComponent(resolved.variant)}` : ""}`;
      }
      if (resolved?.type === "collection" && resolved.handle) return `/products?collection=${encodeURIComponent(resolved.handle)}`;
      if (resolved?.type !== "redirect" || !resolved.location) return null;
      path = resolved.location;
    }
  } catch {}
  return null;
}
