import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle,
  Loader2,
  Package,
  Shield,
  Truck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cartService, type CartItem } from "../lib/cart";
import {
  getSite,
  placeOrder,
  quoteDelivery,
} from "../lib/storefront";
import type {
  DeliveryQuote,
  QuoteBadLine,
  SiteConfig,
} from "../types/storefront";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { SearchableCitySelect } from "./SearchableCitySelect";
import { brandStorageKey } from "../config/brand";

const REF_KEY = brandStorageKey("checkout_reference_v1");
const PENDING_ORDER_KEY = brandStorageKey("pending_order_v1");

function checkoutReference(fingerprint: string): string {
  try {
    const stored = JSON.parse(localStorage.getItem(REF_KEY) || "null");
    if (stored?.fingerprint === fingerprint && stored?.reference)
      return stored.reference;
  } catch {}
  const now = new Date();
  const date = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const random = crypto
    .getRandomValues(new Uint32Array(1))[0]
    .toString(36)
    .toUpperCase()
    .slice(0, 5);
  const reference = `AC-${date}-${random}`;
  localStorage.setItem(REF_KEY, JSON.stringify({ fingerprint, reference }));
  return reference;
}

export function CheckoutErp() {
  const navigate = useNavigate();
  const [items, setItems] = useState<CartItem[]>(cartService.getItems());
  const [site, setSite] = useState<SiteConfig | null>(null);
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);
  const [quoteBad, setQuoteBad] = useState<QuoteBadLine[]>([]);
  const [quoting, setQuoting] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [placedOrder, setPlacedOrder] = useState<any>(null);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [coupon, setCoupon] = useState("");
  const [note, setNote] = useState("");
  const [remindersConsent, setRemindersConsent] = useState(false);

  useEffect(() => cartService.subscribe(setItems), []);
  useEffect(() => {
    getSite()
      .then(setSite)
      .catch(() => toast.error("Could not load delivery cities"));
  }, []);

  const basket = useMemo(
    () =>
      items.map((item) => ({ code: item.variant.code, qty: item.quantity })),
    [items],
  );
  const fingerprint = useMemo(
    () =>
      basket
        .map((line) => `${line.code}:${line.qty}`)
        .sort()
        .join("|"),
    [basket],
  );
  const reference = useMemo(
    () => checkoutReference(fingerprint),
    [fingerprint],
  );

  useEffect(() => {
    if (!city || !basket.length) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setQuoting(true);
      setQuoteError("");
      setQuoteBad([]);
      try {
        const next = await quoteDelivery({
          city,
          items: basket,
          coupon_code: coupon.trim() || undefined,
          mobile: mobile.trim() || undefined,
        });
        if (!cancelled) {
          setQuote(next);
          setQuoteBad(next.bad || []);
        }
      } catch (error: any) {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(error?.message || "Could not calculate delivery");
          setQuoteBad(error?.details?.bad || []);
        }
      } finally {
        if (!cancelled) setQuoting(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [city, coupon, mobile, fingerprint]);

  const badCodes = new Map(quoteBad.map((line) => [line.code, line]));
  const discount = quote?.coupon?.ok ? quote.coupon.discount : 0;
  const total = quote ? quote.items_total - discount + quote.cod : 0;
  const estimatedItemsTotal = items.reduce(
    (sum, item) => sum + Number(item.variant.price || 0) * item.quantity,
    0,
  );
  const displayedItemsTotal = quote?.items_total ?? estimatedItemsTotal;
  const displayedTotal = quote ? total : estimatedItemsTotal;
  const checkoutBlockReason = !city
    ? "Search for your city and select it to calculate delivery."
    : quoting
      ? "Calculating current prices and delivery…"
      : quoteBad.length
        ? "Remove or update the unavailable cart items shown above."
        : quoteError
          ? quoteError
          : !quote
            ? "Delivery pricing is not available yet. Please select the city again."
            : "";

  const submit = async () => {
    if (!name.trim() || !mobile.trim() || !address.trim() || !city) {
      toast.error("Name, mobile, address and city are required");
      return;
    }
    if (!quote || quoteBad.length || quoteError) {
      toast.error("Resolve the cart pricing issues first");
      return;
    }
    setPlacing(true);
    try {
      const finalQuote = await quoteDelivery({
        city,
        items: basket,
        coupon_code: coupon.trim() || undefined,
        mobile: mobile.trim(),
      });
      const finalDiscount = finalQuote.coupon?.ok
        ? finalQuote.coupon.discount
        : 0;
      const finalTotal =
        finalQuote.items_total - finalDiscount + finalQuote.cod;
      if (Math.abs(finalTotal - total) > 0.5) {
        setQuote(finalQuote);
        toast.info(
          "Your total changed. Please review it and place the order again.",
        );
        return;
      }
      let orderPayload: any = null;
      try {
        const stored = JSON.parse(
          localStorage.getItem(PENDING_ORDER_KEY) || "null",
        );
        if (stored?.order?.order_number === reference) orderPayload = stored;
      } catch {}
      if (!orderPayload) {
        orderPayload = {
          order: {
            order_number: reference,
            customer: {
              name: name.trim(),
              mobile: mobile.trim(),
              address: address.trim(),
              city,
              email: email.trim() || undefined,
              reminders_consent: remindersConsent,
              language: "en",
            },
            items: basket,
            coupon_code: finalQuote.coupon?.ok
              ? finalQuote.coupon.code
              : undefined,
            discount: finalDiscount,
            delivery_from_rates: true,
            payment: { mode: "cod" },
            total: finalTotal,
            note: note.trim() || undefined,
            source: {
              app_version: import.meta.env.VITE_APP_VERSION || "1.0.0",
              device: navigator.userAgent.slice(0, 120),
            },
          },
        };
        localStorage.setItem(PENDING_ORDER_KEY, JSON.stringify(orderPayload));
      }
      const response = await placeOrder(orderPayload);
      const purchasedItems = items.map((item) => {
        const quotedLine = finalQuote.lines.find(
          (line) => line.code === item.variant.code,
        );
        return {
          code: item.variant.code,
          title: item.product.title,
          variant: item.variant.title,
          quantity: item.quantity,
          image: item.variant.photo || item.product.image,
          unitPrice: Number(quotedLine?.price ?? item.variant.price),
          amount: Number(
            quotedLine?.amount ?? item.variant.price * item.quantity,
          ),
        };
      });
      setPlacedOrder({ ...response, purchasedItems });
      cartService.clearCheckout();
      localStorage.removeItem(REF_KEY);
      localStorage.removeItem(PENDING_ORDER_KEY);
    } catch (error: any) {
      if (error?.code === "total_mismatch") {
        localStorage.removeItem(PENDING_ORDER_KEY);
        toast.info("The price changed. Refreshing your total now.");
        try {
          setQuote(
            await quoteDelivery({
              city,
              items: basket,
              coupon_code: coupon.trim() || undefined,
              mobile,
            }),
          );
        } catch {}
      } else toast.error(error?.message || "Could not place the order");
    } finally {
      setPlacing(false);
    }
  };

  if (placedOrder)
    return (
      <div className="min-h-screen bg-gray-50 px-4 py-16">
        <div className="mx-auto max-w-md rounded-3xl bg-white p-6 text-center shadow-sm">
          <CheckCircle
            className="mx-auto mb-4 text-[var(--brand-primary)]"
            size={64}
          />
          <h1 className="text-2xl font-bold text-gray-900">Order placed</h1>
          <p className="mt-2 text-gray-600">Your order number is</p>
          <p className="mt-2 text-3xl font-black text-[var(--brand-primary)]">
            {placedOrder.order_number}
          </p>
          <p className="mt-3 text-sm text-gray-500">
            Pay the rider Rs.
            {Number(placedOrder.total || total).toLocaleString()} on delivery.
          </p>
          <p className="mt-3 text-sm font-medium text-gray-700">
            Thank you for your order! These are the items you purchased.
          </p>
          <section className="mt-5 rounded-2xl border bg-gray-50 p-4 text-left">
            <h2 className="mb-3 font-bold text-gray-900">Purchased items</h2>
            <div className="divide-y">
              {(placedOrder.purchasedItems || []).map((item: any) => (
                <div key={item.code} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.title}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <Package className="m-4 text-gray-300" size={24} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-semibold text-gray-900">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {item.code} · Qty {item.quantity}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold text-gray-900">
                    Rs.{Number(item.amount).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </section>
          <Button
            onClick={() => navigate("/tracking")}
            className="mt-6 w-full bg-[var(--brand-primary)]"
          >
            Track order
          </Button>
          <Button
            onClick={() => navigate("/products")}
            variant="outline"
            className="mt-3 w-full"
          >
            Continue shopping
          </Button>
        </div>
      </div>
    );

  if (!items.length)
    return (
      <div className="min-h-screen bg-gray-50 px-4 py-20 text-center">
        <Package className="mx-auto text-gray-300" size={56} />
        <p className="mt-4 text-gray-600">Your cart is empty</p>
        <Button
          className="mt-4 bg-[var(--brand-primary)]"
          onClick={() => navigate("/products")}
        >
          Browse products
        </Button>
      </div>
    );

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <header className="sticky top-0 z-10 border-b bg-white safe-top">
        <div className="mx-auto flex max-w-md items-center gap-4 px-4 py-4">
          <button onClick={() => navigate(-1)}>
            <ArrowLeft />
          </button>
          <h1 className="text-xl font-bold">Checkout</h1>
        </div>
      </header>
      <main className="mx-auto max-w-md space-y-5 px-4 py-6">
        <section className="rounded-2xl border bg-white p-4">
          <h2 className="mb-3 font-bold">Order summary</h2>
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.variant.code} className="flex gap-3">
                <img
                  src={item.variant.photo || item.product.image}
                  className="h-14 w-14 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {item.product.title}
                  </p>
                  <p className="text-xs text-gray-500">
                    {item.variant.title} · Qty {item.quantity}
                  </p>
                  <p className="text-sm font-bold text-[var(--brand-primary)]">
                    Rs.
                    {(
                      quote?.lines?.find(
                        (line) => line.code === item.variant.code,
                      )?.amount ?? item.variant.price * item.quantity
                    ).toLocaleString()}
                  </p>
                  {badCodes.has(item.variant.code) && (
                    <p className="text-xs font-semibold text-red-600">
                      {badCodes
                        .get(item.variant.code)
                        ?.reason.replace(/_/g, " ")}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
        <section className="space-y-4 rounded-2xl border bg-white p-4">
          <h2 className="font-bold">Delivery information</h2>
          <div>
            <Label htmlFor="name">Full name *</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="mobile">Mobile *</Label>
            <Input
              id="mobile"
              type="tel"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="03001234567"
            />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="address">Address *</Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House, street and area"
            />
          </div>
          <div>
            <Label htmlFor="city">City *</Label>
            <SearchableCitySelect
              cities={site?.cities || []}
              value={city}
              onChange={setCity}
              loading={!site}
            />
            <p className="mt-1 text-xs text-gray-500">
              Type to search, then select a delivery city.
            </p>
          </div>
          <div>
            <Label htmlFor="coupon">Coupon</Label>
            <Input
              id="coupon"
              value={coupon}
              onChange={(e) => setCoupon(e.target.value.toUpperCase())}
              placeholder="Optional"
            />
            {quote?.coupon && (
              <p
                className={`mt-1 text-xs ${quote.coupon.ok ? "text-green-600" : "text-red-600"}`}
              >
                {quote.coupon.label || quote.coupon.message}
              </p>
            )}
          </div>
          <div>
            <Label htmlFor="note">Delivery note</Label>
            <Input
              id="note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <label className="flex items-start gap-3 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={remindersConsent}
              onChange={(e) => setRemindersConsent(e.target.checked)}
              className="mt-1"
            />
            Send useful WhatsApp reorder reminders.
          </label>
        </section>
        <section className="rounded-2xl border bg-white p-4">
          {quoting ? (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Loader2 className="animate-spin" size={16} />
              Calculating current prices…
            </div>
          ) : (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Items</span>
                <span>
                  Rs.{displayedItemsTotal.toLocaleString()}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span>- Rs.{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>COD delivery</span>
                <span>
                  {quote ? `Rs.${quote.cod.toLocaleString()}` : "Select city"}
                </span>
              </div>
              <div className="flex justify-between border-t pt-2 text-lg font-bold">
                <span>Total</span>
                <span className="text-[var(--brand-primary)]">
                  Rs.{total.toLocaleString()}
                </span>
              </div>
            </div>
          )}
          {quoteError && (
            <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {quoteError}
            </p>
          )}
        </section>
        <div className="flex justify-center gap-8 py-2 text-center text-xs text-gray-500">
          <span>
            <Shield className="mx-auto mb-1 text-[var(--brand-primary)]" />
            Secure order
          </span>
          <span>
            <Truck className="mx-auto mb-1 text-[var(--brand-primary)]" />
            Cash on delivery
          </span>
        </div>
        <Button
          onClick={submit}
          disabled={
            placing ||
            quoting ||
            !quote ||
            quoteBad.length > 0 ||
            Boolean(quoteError)
          }
          className="w-full bg-[var(--brand-primary)] py-6 text-lg font-bold"
        >
          {placing ? (
            <>
              <Loader2 className="mr-2 animate-spin" />
              Placing order…
            </>
          ) : (
            `Place COD order · Rs.${displayedTotal.toLocaleString()}`
          )}
        </Button>
        {checkoutBlockReason && (
          <p className="-mt-3 text-center text-sm text-gray-600" role="status">
            {checkoutBlockReason}
          </p>
        )}
      </main>
    </div>
  );
}
