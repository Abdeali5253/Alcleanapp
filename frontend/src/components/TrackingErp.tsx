import { useEffect, useState } from "react";
import {
  CheckCircle,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Package,
  RefreshCw,
  Search,
  Truck,
  XCircle,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { authService } from "../lib/auth";
import { cartService } from "../lib/cart";
import { findVariants, getAccountOrders, trackOrder } from "../lib/storefront";
import type { AccountOrder } from "../types/storefront";
import { UnifiedHeader } from "./UnifiedHeader";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { brand } from "../config/brand";
import { normalizeAccountOrder } from "../lib/order-tracking";

function stageIcon(stage?: string) {
  if (stage === "delivered") return <CheckCircle className="text-green-600" />;
  if (stage === "cancelled") return <XCircle className="text-red-600" />;
  if (stage === "on_the_way") return <Truck className="text-blue-600" />;
  return <Clock className="text-amber-600" />;
}

export function TrackingErp() {
  const navigate = useNavigate();
  const [user, setUser] = useState(authService.getUser());
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [number, setNumber] = useState("");
  const [mobile, setMobile] = useState(user?.mobile || "");
  const [guestOrder, setGuestOrder] = useState<AccountOrder | null>(null);

  const load = async (token?: string, requestedPage = 1) => {
    const resolved = token || authService.getAccessToken();
    if (!resolved) return;
    setLoading(true);
    try {
      const result = await getAccountOrders(resolved, requestedPage, 20);
      const next = result.orders.map(normalizeAccountOrder);
      setOrders((current) =>
        requestedPage === 1 ? next : [...current, ...next],
      );
      setTotalOrders(result.total);
      setPage(requestedPage);
    } catch (error: any) {
      if (error?.code === "signed_out") await authService.logOut();
      else toast.error(error?.message || "Could not load your orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(
    () =>
      authService.subscribe((next) => {
        setUser(next);
        setMobile(next?.mobile || "");
        if (next) void load(next.accessToken);
        else setOrders([]);
      }),
    [],
  );

  const guestTrack = async () => {
    if (!number.trim() || !mobile.trim()) {
      toast.error("Enter the order number and mobile");
      return;
    }
    setLoading(true);
    try {
      setGuestOrder(
        normalizeAccountOrder(await trackOrder(number.trim(), mobile.trim())),
      );
    } catch (error: any) {
      setGuestOrder(null);
      toast.error(error?.message || "Order not found");
    } finally {
      setLoading(false);
    }
  };

  const reorder = async (order: AccountOrder) => {
    const lines =
      order.reorder ||
      order.lines?.map((line) => ({ code: line.code, qty: line.qty })) ||
      [];
    if (!lines.length) {
      toast.error("This order has no products available to reorder");
      return;
    }
    setLoading(true);
    try {
      const found = await findVariants(lines.map((line) => line.code));
      let added = 0;
      for (const line of lines) {
        const match = found.get(line.code);
        if (!match?.variant.available) continue;
        try {
          cartService.addToCart(match.product, line.qty, match.variant);
          added += 1;
        } catch {}
      }
      if (!added) toast.error("These products are currently unavailable");
      else {
        toast.success("Available products were added to your cart");
        navigate("/cart");
      }
    } finally {
      setLoading(false);
    }
  };

  const visibleOrders = guestOrder ? [guestOrder] : orders;
  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <UnifiedHeader />
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Track orders</h1>
            <p className="text-sm text-gray-500">
              Current status from {brand.name}
            </p>
          </div>
          {user && (
            <button
              onClick={() => load()}
              disabled={loading}
              className="rounded-full border bg-white p-2"
            >
              <RefreshCw className={loading ? "animate-spin" : ""} size={19} />
            </button>
          )}
        </div>
        {!user && (
          <section className="space-y-4 rounded-2xl border bg-white p-5">
            <div>
              <Label htmlFor="order-number">Order number</Label>
              <Input
                id="order-number"
                value={number}
                onChange={(e) => setNumber(e.target.value)}
                placeholder="21612"
              />
            </div>
            <div>
              <Label htmlFor="track-mobile">Mobile used on the order</Label>
              <Input
                id="track-mobile"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                type="tel"
                placeholder="03001234567"
              />
            </div>
            <Button
              onClick={guestTrack}
              disabled={loading}
              className="w-full bg-[var(--brand-primary)]"
            >
              {loading ? (
                <Loader2 className="mr-2 animate-spin" />
              ) : (
                <Search className="mr-2" size={18} />
              )}
              Track order
            </Button>
            <p className="text-center text-xs text-gray-500">
              <Link
                to="/account"
                className="font-semibold text-[var(--brand-primary-dark)]"
              >
                Sign in with your mobile
              </Link>{" "}
              to see every past order.
            </p>
          </section>
        )}
        {loading && !visibleOrders.length && (
          <div className="py-12 text-center">
            <Loader2 className="mx-auto animate-spin text-[var(--brand-primary)]" />
            <p className="mt-3 text-sm text-gray-500">Loading orders¦</p>
          </div>
        )}
        {!loading && user && !orders.length && (
          <div className="rounded-2xl bg-white py-12 text-center">
            <Package className="mx-auto text-gray-300" size={52} />
            <p className="mt-3 text-gray-600">
              No orders found for this mobile number.
            </p>
          </div>
        )}
        <div className="space-y-4">
          {visibleOrders.map((order) => (
            <article
              key={String(order.id)}
              className="overflow-hidden rounded-2xl border bg-white"
            >
              <header className="flex items-center gap-3 border-b p-4">
                {stageIcon(order.stage)}
                <div className="flex-1">
                  <h2 className="font-bold">Order {order.order_number}</h2>
                  <p className="text-xs text-gray-500">
                    {order.created_at
                      ? new Date(order.created_at).toLocaleString("en-PK", {
                          dateStyle: "medium",
                        })
                      : "Date pending"}
                  </p>
                </div>
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold">
                  {order.status_label || order.status || "Received"}
                </span>
              </header>
              <div className="space-y-4 p-4">
                {order.lines?.map((line) => (
                  <div key={line.code} className="flex gap-3">
                    <img
                      src={line.photo || ""}
                      className="h-12 w-12 rounded-lg bg-gray-100 object-cover"
                    />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">
                        {line.title || line.code}
                      </p>
                      <p className="text-xs text-gray-500">
                        {line.code} · Qty {line.qty}
                      </p>
                    </div>
                    {line.price != null && (
                      <p className="text-sm font-semibold">
                        Rs.{Number(line.price * line.qty).toLocaleString()}
                      </p>
                    )}
                  </div>
                ))}
                <div className="flex justify-between border-t pt-3 font-bold">
                  <span>Total</span>
                  <span className="text-[var(--brand-primary)]">
                    Rs.{order.total.toLocaleString()}
                  </span>
                </div>
                {order.delivery && (
                  <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-800">
                    <p className="font-semibold">
                      {order.delivery.courier ||
                        order.delivery.name ||
                        "Delivery update"}
                    </p>
                    {order.delivery.tracking_number && (
                      <p>Tracking: {order.delivery.tracking_number}</p>
                    )}
                    {order.delivery.phone && (
                      <p>Contact: {order.delivery.phone}</p>
                    )}
                    {order.tracking_url && (
                      <a
                        href={order.tracking_url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 font-semibold underline"
                      >
                        Open live courier tracking <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                )}
                {order.timeline && order.timeline.length > 0 && (
                  <div>
                    <h3 className="mb-3 text-sm font-bold text-gray-900">
                      Complete tracking timeline
                    </h3>
                    <div className="relative space-y-0 pl-1 before:absolute before:bottom-3 before:left-[9px] before:top-3 before:w-px before:bg-gray-200">
                    {order.timeline.map((event, index) => (
                      <div
                        key={`${event.label}-${index}`}
                        className="relative flex gap-3 pb-4 last:pb-0"
                      >
                        <div
                          className={`z-10 mt-1 h-3 w-3 shrink-0 rounded-full ring-4 ring-white ${
                            event.completed === false ? "bg-gray-300" : "bg-[var(--brand-primary)]"
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold">
                            {event.label || event.status}
                          </p>
                          {event.details && (
                            <p className="text-xs text-gray-500">
                              {event.details}
                            </p>
                          )}
                          {event.location && (
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-500">
                              <MapPin size={12} /> {event.location}
                            </p>
                          )}
                          {event.timestamp && (
                            <p className="text-[11px] text-gray-400">
                              {new Date(event.timestamp).toLocaleString(
                                "en-PK",
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                    </div>
                  </div>
                )}
                {user && (
                  <Button
                    variant="outline"
                    onClick={() => reorder(order)}
                    disabled={loading}
                    className="w-full"
                  >
                    Buy again
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
        {user && orders.length < totalOrders && (
          <Button
            variant="outline"
            disabled={loading}
            onClick={() => load(undefined, page + 1)}
            className="w-full"
          >
            {loading && <Loader2 className="mr-2 animate-spin" />}Load more
            orders
          </Button>
        )}
      </main>
    </div>
  );
}
