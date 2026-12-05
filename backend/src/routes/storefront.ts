import { Request, Response, Router } from "express";
import {
  erpRequest,
  parsePlatform,
  parseStorefrontSite,
  type AppPlatform,
  type StorefrontSite,
} from "../erp-client.js";
import { enrichTrackingPayload } from "../services/courier-tracking.js";

const router = Router();

function platform(req: Request, res: Response): AppPlatform | null {
  const parsed = parsePlatform(req.header("X-App-Platform") || req.header("X-Alclean-Platform"));
  if (!parsed) {
    res.status(400).json({ ok: false, error: "bad_platform", message: "A valid app platform is required" });
    return null;
  }
  return parsed;
}

function site(req: Request, res: Response): StorefrontSite | null {
  const parsed = parseStorefrontSite(req.header("X-Storefront-Site"));
  if (!parsed) {
    res.status(400).json({ ok: false, error: "bad_site", message: "A valid storefront site is required" });
    return null;
  }
  return parsed;
}

function customerToken(req: Request): string | undefined {
  return req.header("Authorization")?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
}

function requireCustomerToken(req: Request, res: Response): string | null {
  const token = customerToken(req);
  if (!token) {
    res.status(401).json({ ok: false, error: "signed_out", message: "Sign in is required" });
    return null;
  }
  return token;
}

async function forward(
  req: Request,
  res: Response,
  path: string,
  options: { method?: "GET" | "POST"; body?: unknown; token?: string } = {},
): Promise<void> {
  const selectedPlatform = platform(req, res);
  if (!selectedPlatform) return;
  const selectedSite = site(req, res);
  if (!selectedSite) return;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(req.query)) {
    if (typeof value === "string") query.append(key, value);
    else if (Array.isArray(value)) value.forEach((entry) => typeof entry === "string" && query.append(key, entry));
  }
  const result = await erpRequest(path, {
    site: selectedSite,
    platform: selectedPlatform,
    method: options.method,
    body: options.body,
    query,
    customerToken: options.token,
    ifNoneMatch: req.header("If-None-Match") || undefined,
  });
  if (path === "site" && result.status === 200) {
    const upstreamSite = (result.body as { site?: { code?: unknown } } | null)?.site?.code;
    if (upstreamSite !== selectedSite) {
      const error = new Error(`ERP credential returned ${String(upstreamSite || "unknown")} instead of ${selectedSite}`) as Error & {
        status?: number;
        code?: string;
      };
      error.status = 502;
      error.code = "site_key_mismatch";
      throw error;
    }
  }
  if (result.headers.etag) res.setHeader("ETag", result.headers.etag);
  if (result.headers["cache-control"]) res.setHeader("Cache-Control", result.headers["cache-control"]);
  if (result.status === 304) {
    res.status(304).end();
    return;
  }
  const body = result.status === 200 && (path === "track" || path === "account/orders")
    ? await enrichTrackingPayload(result.body)
    : result.body;
  res.status(result.status).json(body);
}

router.get("/site", (req, res, next) => forward(req, res, "site").catch(next));
router.get("/collections", (req, res, next) => forward(req, res, "collections").catch(next));
router.get("/collections/:handle", (req, res, next) =>
  forward(req, res, `collections/${encodeURIComponent(req.params.handle)}`).catch(next),
);
router.get("/products", (req, res, next) => forward(req, res, "products").catch(next));
router.get("/products/:handle", (req, res, next) =>
  forward(req, res, `products/${encodeURIComponent(req.params.handle)}`).catch(next),
);
router.get("/search", (req, res, next) => forward(req, res, "search").catch(next));
router.get("/resolve", (req, res, next) => forward(req, res, "resolve").catch(next));
router.get("/pages", (req, res, next) => forward(req, res, "pages").catch(next));
router.get("/pages/:handle", (req, res, next) =>
  forward(req, res, `pages/${encodeURIComponent(req.params.handle)}`).catch(next),
);
router.get("/blogs", (req, res, next) => forward(req, res, "blogs").catch(next));
router.get("/blogs/:blog/:handle", (req, res, next) =>
  forward(req, res, `blogs/${encodeURIComponent(req.params.blog)}/${encodeURIComponent(req.params.handle)}`).catch(next),
);
router.get("/blogs/:blog", (req, res, next) =>
  forward(req, res, `blogs/${encodeURIComponent(req.params.blog)}`).catch(next),
);
router.get("/resellers/:code", (req, res, next) =>
  forward(req, res, `resellers/${encodeURIComponent(req.params.code)}`).catch(next),
);
router.get("/baskets/:token", (req, res, next) =>
  forward(req, res, `baskets/${encodeURIComponent(req.params.token)}`).catch(next),
);

router.post("/delivery-quote", (req, res, next) =>
  forward(req, res, "delivery-quote", { method: "POST", body: req.body }).catch(next),
);
router.post("/orders", (req, res, next) =>
  forward(req, res, "orders", { method: "POST", body: req.body }).catch(next),
);
router.post("/orders/change", (req, res, next) =>
  forward(req, res, "orders/change", { method: "POST", body: req.body }).catch(next),
);
router.post("/baskets/abandoned", (req, res, next) =>
  forward(req, res, "baskets/abandoned", { method: "POST", body: req.body }).catch(next),
);
router.post("/quotations", (req, res, next) =>
  forward(req, res, "quotations", { method: "POST", body: req.body }).catch(next),
);
for (const action of ["create", "pause", "resume", "skip", "change", "list"] as const) {
  router.post(`/plans/${action}`, (req, res, next) =>
    forward(req, res, `plans/${action}`, { method: "POST", body: req.body }).catch(next),
  );
}
router.post("/track", (req, res, next) =>
  forward(req, res, "track", { method: "POST", body: req.body }).catch(next),
);
router.post("/auth/start", (req, res, next) =>
  forward(req, res, "auth/start", { method: "POST", body: req.body }).catch(next),
);
router.post("/auth/verify", (req, res, next) =>
  forward(req, res, "auth/verify", { method: "POST", body: req.body }).catch(next),
);
router.post("/auth/sign-out", (req, res, next) => {
  const token = requireCustomerToken(req, res);
  if (!token) return;
  forward(req, res, "auth/sign-out", { method: "POST", token }).catch(next);
});
router.get("/account", (req, res, next) => {
  const token = requireCustomerToken(req, res);
  if (!token) return;
  forward(req, res, "account", { method: "POST", token }).catch(next);
});
router.get("/account/orders", (req, res, next) => {
  const token = requireCustomerToken(req, res);
  if (!token) return;
  const page = Number(req.query.page || 1);
  const perPage = Math.min(50, Math.max(1, Number(req.query.per_page || 10)));
  forward(req, res, "account/orders", {
    method: "POST",
    token,
    body: { page: Number.isFinite(page) ? Math.max(1, page) : 1, per_page: perPage },
  }).catch(next);
});
router.put("/account", (req, res, next) => {
  const token = requireCustomerToken(req, res);
  if (!token) return;
  forward(req, res, "account/update", { method: "POST", token, body: { customer: req.body?.customer } }).catch(next);
});
router.delete("/account", (req, res, next) => {
  const token = requireCustomerToken(req, res);
  if (!token) return;
  forward(req, res, "account/delete", { method: "POST", token, body: { confirm: req.body?.confirm === true } }).catch(next);
});

export default router;
