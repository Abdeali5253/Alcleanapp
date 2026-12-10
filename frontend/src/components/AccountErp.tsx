import {
  Bell,
  ChevronRight,
  Clock3,
  HelpCircle,
  Info,
  MessageCircle,
  PackageSearch,
  ShoppingBag,
  Smartphone,
} from "lucide-react";
import { Link } from "react-router-dom";
import { brand } from "../config/brand";
import { UnifiedHeader } from "./UnifiedHeader";
import { Button } from "./ui/button";

const supportLinks = [
  { icon: Bell, label: "Notifications", description: "Order and offer updates", link: "/notifications" },
  { icon: HelpCircle, label: "Help & Support", description: "Answers and assistance", link: "/help-support" },
  { icon: Info, label: `About ${brand.name}`, description: "Learn more about us", link: "/about" },
  { icon: MessageCircle, label: "Contact Us", description: "Get in touch", link: "/contact" },
];

export function AccountErp() {
  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <UnifiedHeader />
      <main className="mx-auto max-w-md space-y-5 px-4 py-8">
        <section className="overflow-hidden rounded-3xl border bg-white shadow-sm">
          <div className="bg-gradient-to-br from-[var(--brand-primary)] to-[var(--brand-primary-deep)] px-6 py-8 text-center text-white">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/20">
              <Smartphone size={32} />
            </div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
              <Clock3 size={14} /> Coming next update
            </div>
            <h1 className="text-2xl font-bold">Customer login is coming soon</h1>
            <p className="mt-2 text-sm leading-6 text-white/85">
              Our team is preparing secure mobile, Apple and Google sign-in for a future update.
            </p>
          </div>
          <div className="space-y-3 p-5">
            <p className="text-center text-sm text-gray-600">
              You can browse the complete product range, place orders and track every order without an account.
            </p>
            <Link to="/products" className="block">
              <Button className="w-full bg-[var(--brand-primary)] py-6">
                <ShoppingBag className="mr-2" size={19} /> Browse products
              </Button>
            </Link>
            <Link to="/tracking" className="block">
              <Button variant="outline" className="w-full py-6">
                <PackageSearch className="mr-2" size={19} /> Track an order
              </Button>
            </Link>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border bg-white">
          {supportLinks.map((item) => (
            <Link key={item.link} to={item.link} className="flex items-center gap-4 border-b p-4 last:border-0 hover:bg-gray-50">
              <item.icon className="text-[var(--brand-primary)]" size={22} />
              <div className="flex-1">
                <p className="font-semibold text-gray-900">{item.label}</p>
                <p className="text-xs text-gray-500">{item.description}</p>
              </div>
              <ChevronRight className="text-gray-400" size={18} />
            </Link>
          ))}
        </section>
      </main>
    </div>
  );
}
