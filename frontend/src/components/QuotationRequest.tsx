import { useEffect, useMemo, useState } from "react";
import { Building2, CheckCircle2, Loader2, MessageSquareText } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { brand, brandStorageKey } from "../config/brand";
import { cartService } from "../lib/cart";
import { getSite, submitQuotation } from "../lib/storefront";
import { UnifiedHeader } from "./UnifiedHeader";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";

const REQUEST_KEY = brandStorageKey("pending_quotation_request_id");

function requestId(): string {
  const existing = sessionStorage.getItem(REQUEST_KEY);
  if (existing) return existing;
  const value = `app-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`.slice(0, 40);
  sessionStorage.setItem(REQUEST_KEY, value);
  return value;
}

export function QuotationRequest() {
  const cart = useMemo(() => cartService.getItems(), []);
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [reference, setReference] = useState("");
  const [form, setForm] = useState({ company: "", contact: "", mobile: "", email: "", city: "", message: "" });

  useEffect(() => { getSite().then((site) => setCities(site.cities || [])).catch(() => undefined); }, []);
  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async () => {
    if (!form.company.trim() || !form.contact.trim() || !form.mobile.trim() || !form.city.trim()) {
      toast.error("Company, contact person, mobile and city are required");
      return;
    }
    if (!form.message.trim() && !cart.length) {
      toast.error("Add products to your cart or describe what you need");
      return;
    }
    setLoading(true);
    try {
      const result = await submitQuotation({
        company: form.company.trim(), contact_person: form.contact.trim(), mobile: form.mobile.trim(),
        email: form.email.trim() || undefined, city: form.city.trim(), message: form.message.trim() || undefined,
        items: cart.length ? cart.map((item) => ({ code: item.variant.code, qty: item.quantity })) : undefined,
        request_id: requestId(),
      });
      setReference(result.reference);
      sessionStorage.removeItem(REQUEST_KEY);
    } catch (error: any) { toast.error(error?.message || "Could not submit the quotation request"); }
    finally { setLoading(false); }
  };

  if (reference) return <div className="min-h-screen bg-gray-50 pb-24"><UnifiedHeader/><main className="mx-auto max-w-lg px-4 py-12"><section className="rounded-3xl border bg-white p-8 text-center shadow-sm"><CheckCircle2 className="mx-auto text-[var(--brand-primary)]" size={58}/><h1 className="mt-4 text-2xl font-bold">Request received</h1><p className="mt-2 text-gray-600">Quote reference</p><p className="mt-1 text-3xl font-extrabold text-[var(--brand-primary-deep)]">{reference}</p><p className="mt-4 text-sm text-gray-600">The {brand.name} business team will contact you with pricing and branding options.</p><Link to="/" className="mt-6 inline-flex rounded-xl bg-[var(--brand-primary)] px-6 py-3 font-semibold text-white">Back to home</Link></section></main></div>;

  return <div className="min-h-screen bg-gray-50 pb-24"><UnifiedHeader/><main className="mx-auto max-w-2xl px-4 py-7"><header className="mb-6"><div className="mb-3 inline-flex rounded-2xl bg-[var(--brand-primary)]/10 p-3 text-[var(--brand-primary)]"><Building2 size={28}/></div><h1 className="text-2xl font-bold text-gray-900">Request a business quotation</h1><p className="mt-2 text-sm text-gray-600">Tell us what you need, including quantities, printing and logo requirements.</p></header><section className="space-y-5 rounded-3xl border bg-white p-5 shadow-sm"><div><Label htmlFor="quote-company">Company</Label><Input id="quote-company" value={form.company} onChange={(e) => update("company", e.target.value)} placeholder="ABC Traders"/></div><div><Label htmlFor="quote-contact">Contact person</Label><Input id="quote-contact" value={form.contact} onChange={(e) => update("contact", e.target.value)} placeholder="Your name"/></div><div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="quote-mobile">Mobile</Label><Input id="quote-mobile" type="tel" value={form.mobile} onChange={(e) => update("mobile", e.target.value)} placeholder="03001234567"/></div><div><Label htmlFor="quote-email">Email</Label><Input id="quote-email" type="email" value={form.email} onChange={(e) => update("email", e.target.value)} placeholder="name@company.com"/></div></div><div><Label htmlFor="quote-city">City</Label>{cities.length ? <select id="quote-city" value={form.city} onChange={(e) => update("city", e.target.value)} className="mt-1 h-11 w-full rounded-md border bg-white px-3 text-sm"><option value="">Select city</option>{cities.map((city) => <option key={city} value={city}>{city}</option>)}</select> : <Input id="quote-city" value={form.city} onChange={(e) => update("city", e.target.value)} placeholder="Karachi"/>}</div>{cart.length > 0 && <div className="rounded-2xl bg-[var(--brand-soft)] p-4"><p className="font-semibold">Products from your cart</p><div className="mt-2 space-y-1 text-sm text-gray-600">{cart.map((item) => <p key={item.variant.code}>{item.product.title} · {item.variant.code} · Qty {item.quantity}</p>)}</div></div>}<div><Label htmlFor="quote-message">Requirements</Label><div className="relative"><MessageSquareText className="absolute left-3 top-3 text-gray-400" size={18}/><textarea id="quote-message" value={form.message} onChange={(e) => update("message", e.target.value)} rows={5} maxLength={2000} placeholder="Quantity, logo printing, colors, packaging and delivery date" className="mt-1 w-full rounded-xl border py-3 pl-10 pr-3 text-sm outline-none focus:border-[var(--brand-primary)]"/></div></div><Button onClick={submit} disabled={loading} className="w-full bg-[var(--brand-primary)] py-6 hover:bg-[var(--brand-primary-dark)]">{loading && <Loader2 className="mr-2 animate-spin"/>}Submit quotation request</Button></section></main></div>;
}
