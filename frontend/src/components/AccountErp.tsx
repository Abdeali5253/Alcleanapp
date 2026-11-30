import { useEffect, useState } from "react";
import { Bell, BriefcaseBusiness, ChevronRight, Heart, HelpCircle, Info, Loader2, LogOut, MessageCircle, Package, ShieldCheck, Trash2, User } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { authService, type User as AuthUser } from "../lib/auth";
import { UnifiedHeader } from "./UnifiedHeader";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { brand, isAlbizco } from "../config/brand";

const menuItems = [
  { icon: Package, label: "My Orders", description: "History, delivery and buy again", link: "/tracking" },
  ...(isAlbizco ? [{ icon: BriefcaseBusiness, label: "Business Quotation", description: "Bulk orders, branding and custom requirements", link: "/quotation" }] : []),
  { icon: Heart, label: "My Wishlist", description: "Your saved products", link: "/wishlist" },
  { icon: User, label: "Edit Profile", description: "Update your name and email", link: "/edit-profile" },
  { icon: Bell, label: "Notifications", description: "Notification preferences", link: "/notifications" },
  { icon: HelpCircle, label: "Help & Support", description: "FAQs and support", link: "/help-support" },
  { icon: Info, label: "About Us", description: `Learn more about ${brand.name}`, link: "/about" },
  { icon: MessageCircle, label: "Contact Us", description: "Get in touch", link: "/contact" },
];

export function AccountErp() {
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(authService.getUser());
  const [mobile, setMobile] = useState("");
  const [code, setCode] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [testCode, setTestCode] = useState("");

  useEffect(() => authService.subscribe(setUser), []);
  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendIn > 0]);

  const requestCode = async () => {
    if (!mobile.trim()) { toast.error("Enter your mobile number"); return; }
    setLoading(true);
    try {
      const result = await authService.startOtp(mobile.trim());
      setMobile(result.mobile || mobile.trim());
      setOtpRequested(true);
      setResendIn(Number(result.resend_in || 60));
      setTestCode(result.test_code || "");
      toast.success(result.sent ? "Verification code sent on WhatsApp" : "Verification code requested");
    } catch (error: any) {
      if (error?.details?.retry_after) setResendIn(Number(error.details.retry_after));
      toast.error(error?.message || "Could not send the code");
    } finally { setLoading(false); }
  };

  const verifyCode = async () => {
    if (!/^\d{6}$/.test(code)) { toast.error("Enter the 6-digit code"); return; }
    setLoading(true);
    try {
      await authService.verifyOtp(mobile, code);
      toast.success("Signed in successfully");
      const redirect = authService.getRedirectAfterLogin();
      if (redirect) navigate(redirect);
    } catch (error: any) {
      const tries = error?.details?.tries_left;
      toast.error(`${error?.message || "The code could not be verified"}${tries != null ? ` (${tries} tries left)` : ""}`);
    } finally { setLoading(false); }
  };

  const removeAccount = async () => {
    if (!window.confirm(`Delete your ${brand.name} account? This signs you out on every device.`)) return;
    if (!window.confirm("This cannot be undone. Delete the account now?")) return;
    setLoading(true);
    try { await authService.deleteAccount(); toast.success("Your account was deleted"); }
    catch (error: any) { toast.error(error?.message || "Could not delete the account"); }
    finally { setLoading(false); }
  };

  if (!user) return (
    <div className="min-h-screen bg-gray-50 pb-24"><UnifiedHeader/><main className="mx-auto max-w-md px-4 py-10"><div className="rounded-3xl border bg-white p-6 shadow-sm"><div className="mb-6 text-center"><div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--brand-primary)]/10"><ShieldCheck className="text-[var(--brand-primary)]" size={32}/></div><h1 className="text-2xl font-bold">Your {brand.name} account</h1><p className="mt-2 text-sm text-gray-600">Use the mobile number from your orders. No password is required.</p></div>{!otpRequested ? <div className="space-y-4"><div><Label htmlFor="login-mobile">Mobile number</Label><Input id="login-mobile" value={mobile} onChange={(e) => setMobile(e.target.value)} type="tel" placeholder="03001234567" autoComplete="tel"/></div><Button onClick={requestCode} disabled={loading} className="w-full bg-[var(--brand-primary)] py-6">{loading && <Loader2 className="mr-2 animate-spin"/>}Send WhatsApp code</Button></div> : <div className="space-y-4"><div><Label htmlFor="otp">6-digit verification code</Label><Input id="otp" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" className="text-center text-2xl tracking-[0.4em]"/></div>{testCode && <p className="rounded-lg bg-amber-50 p-2 text-center text-xs text-amber-700">Test code: {testCode}</p>}<Button onClick={verifyCode} disabled={loading || code.length !== 6} className="w-full bg-[var(--brand-primary)] py-6">{loading && <Loader2 className="mr-2 animate-spin"/>}Verify and sign in</Button><div className="flex justify-between text-sm"><button onClick={() => { setOtpRequested(false); setCode(""); }} className="text-gray-600">Change number</button><button onClick={requestCode} disabled={resendIn > 0 || loading} className="font-semibold text-[var(--brand-primary-dark)] disabled:text-gray-400">{resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}</button></div></div>}</div></main></div>
  );

  return (
    <div className="min-h-screen bg-gray-50 pb-24"><UnifiedHeader/><main className="mx-auto max-w-2xl space-y-5 px-4 py-6"><section className="rounded-3xl bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-primary-deep)] p-6 text-white"><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/20"><User size={30}/></div><div><h1 className="text-xl font-bold">{user.name || `${brand.name} customer`}</h1><p className="text-sm text-white/80">{user.mobile}</p>{user.email && <p className="text-sm text-white/80">{user.email}</p>}</div></div></section><section className="overflow-hidden rounded-2xl border bg-white">{menuItems.map((item) => <Link key={item.link} to={item.link} className="flex items-center gap-4 border-b p-4 last:border-0 hover:bg-gray-50"><item.icon className="text-[var(--brand-primary)]" size={22}/><div className="flex-1"><p className="font-semibold text-gray-900">{item.label}</p><p className="text-xs text-gray-500">{item.description}</p></div><ChevronRight className="text-gray-400" size={18}/></Link>)}</section><Button variant="outline" onClick={() => authService.logOut()} className="w-full py-6"><LogOut className="mr-2" size={18}/>Sign out</Button><button disabled={loading} onClick={removeAccount} className="flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-red-600"><Trash2 size={17}/>Delete account</button></main></div>
  );
}
