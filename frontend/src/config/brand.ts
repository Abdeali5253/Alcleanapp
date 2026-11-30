export type StorefrontSite = "alclean" | "albizco";

export interface BrandCategory {
  title: string;
  handle: string;
  color: string;
  icon: "gift" | "briefcase" | "mug" | "pen" | "trophy" | "bottle" | "chemical" | "equipment" | "kitchen" | "car" | "laundry" | "bathroom";
}

export interface BrandConfig {
  code: StorefrontSite;
  name: string;
  legalName: string;
  domain: string;
  appId: string;
  scheme: string;
  logo: string;
  description: string;
  tagline: string;
  supportPhone: string;
  supportPhoneDisplay: string;
  whatsapp: string;
  email: string;
  corporateEmail: string;
  palette: {
    primary: string;
    primaryDark: string;
    primaryDeep: string;
    primaryRgb: string;
    navy: string;
    foreground: string;
    muted: string;
    soft: string;
  };
  fonts: { display: string; text: string };
  hero: Array<{ url: string; title: string; subtitle: string }>;
  categories: BrandCategory[];
  featuredCollections: Array<{ title: string; handle: string }>;
  homeQuestion: string;
  homeBannerTitle: string;
  homeBannerText: string;
}

const alclean: BrandConfig = {
  code: "alclean",
  name: "AlClean",
  legalName: "Alclean",
  domain: "alclean.pk",
  appId: "com.alclean.app",
  scheme: "alclean",
  logo: "/logo.png",
  description: "Premium cleaning products and equipment in Pakistan",
  tagline: "Professional cleaning solutions for every space",
  supportPhone: "+923343353327",
  supportPhoneDisplay: "+92 334 3353327",
  whatsapp: "923343353327",
  email: "info@alclean.pk",
  corporateEmail: "quaid@alclean.pk",
  palette: {
    primary: "#6DB33F",
    primaryDark: "#5DA035",
    primaryDeep: "#4D8F2E",
    primaryRgb: "109 179 63",
    navy: "#1F2937",
    foreground: "#111827",
    muted: "#6B7280",
    soft: "#F4FAEF",
  },
  fonts: { display: "Inter, system-ui, sans-serif", text: "Inter, system-ui, sans-serif" },
  hero: [
    { url: "https://alclean.pk/cdn/shop/files/alcl_2.jpg?v=1747822069&width=1500", title: "Premium Cleaning Solutions", subtitle: "Professional-grade products for your home" },
    { url: "https://alclean.pk/cdn/shop/files/alcl_3.jpg?v=1747822122&width=1500", title: "Sparkling Clean Spaces", subtitle: "Transform your home with AlClean" },
    { url: "https://alclean.pk/cdn/shop/files/alcl_1.jpg?v=1747822200&width=1500", title: "Professional Quality", subtitle: "Trusted by cleaning professionals" },
  ],
  categories: [
    { icon: "chemical", title: "Cleaning Chemicals", handle: "cleaning-chemicals", color: "#9B59B6" },
    { icon: "equipment", title: "Cleaning Equipment", handle: "cleaning-equipment", color: "#E74C3C" },
    { icon: "kitchen", title: "Kitchen", handle: "kitchen-cleaning-solution", color: "#FF6B6B" },
    { icon: "car", title: "Car Washing", handle: "car-cleaning-solution", color: "#6DB33F" },
    { icon: "laundry", title: "Laundry", handle: "fabric-cleaning-chemical", color: "#00A3E0" },
    { icon: "bathroom", title: "Bathroom", handle: "bathroom-cleaning-solution", color: "#00A3E0" },
  ],
  featuredCollections: [
    { title: "Cleaning Chemicals", handle: "cleaning-chemicals" },
    { title: "Cleaning Equipment", handle: "cleaning-equipment" },
  ],
  homeQuestion: "What do you want to clean?",
  homeBannerTitle: "Made for homes and workplaces across Pakistan",
  homeBannerText: "Choose your size and fragrance, see live stock, and pay cash on delivery.",
};

const albizco: BrandConfig = {
  code: "albizco",
  name: "Albizco",
  legalName: "Albizco",
  domain: "albizco.com",
  appId: "com.albizco.app",
  scheme: "albizco",
  logo: "/brands/albizco/logo.png",
  description: "Corporate gifts, promotional products and personalized items across Pakistan",
  tagline: "Gifts your team, clients and family will keep",
  supportPhone: "+923343353327",
  supportPhoneDisplay: "+92 334 3353327",
  whatsapp: "923343353327",
  email: "albizco@gmail.com",
  corporateEmail: "albizco@gmail.com",
  palette: {
    primary: "#C8262F",
    primaryDark: "#A51C24",
    primaryDeep: "#8F1C22",
    primaryRgb: "200 38 47",
    navy: "#1A1F4B",
    foreground: "#151833",
    muted: "#5E627A",
    soft: "#F6F7FB",
  },
  fonts: {
    display: '"Bricolage Grotesque", Inter, system-ui, sans-serif',
    text: "Inter, system-ui, sans-serif",
  },
  hero: [
    { url: "https://cdn.shopify.com/s/files/1/0707/8894/0073/collections/promotional-mugs.jpg?v=1699882137", title: "Gifts people remember", subtitle: "Personalized mugs, bottles and desk accessories" },
    { url: "https://cdn.shopify.com/s/files/1/0707/8894/0073/collections/trophies-awards.jpg?v=1679275937", title: "Celebrate every achievement", subtitle: "Trophies and awards for teams and events" },
    { url: "https://cdn.shopify.com/s/files/1/0707/8894/0073/collections/executive-desktop-items.jpg?v=1716554626", title: "Make business personal", subtitle: "Bulk gifts and branding for your company" },
  ],
  categories: [
    { icon: "gift", title: "Personalized Gifts", handle: "personalize-gifts", color: "#B23A62" },
    { icon: "briefcase", title: "Corporate Gifts", handle: "promotional-giveaway", color: "#3B3FB8" },
    { icon: "mug", title: "Promotional Mugs", handle: "promotional-mugs", color: "#C8262F" },
    { icon: "pen", title: "Promotional Pens", handle: "promotional-pens", color: "#1A1F4B" },
    { icon: "trophy", title: "Trophies & Awards", handle: "trophies-awards", color: "#B8860B" },
    { icon: "bottle", title: "Flasks & Bottles", handle: "home-flask-bottles", color: "#3B3FB8" },
  ],
  featuredCollections: [
    { title: "Promotional Giveaway", handle: "promotional-giveaway" },
    { title: "Mugs & Drinkware", handle: "promotional-mugs" },
    { title: "Trophies & Awards", handle: "trophies-awards" },
  ],
  homeQuestion: "Who are you shopping for?",
  homeBannerTitle: "One gift or hundreds with your company logo",
  homeBannerText: "Shop ready stock, request a business quotation, and get delivery across Pakistan.",
};

const requestedSite = String(
  import.meta.env.VITE_STOREFRONT_SITE || (import.meta.env.MODE === "albizco" ? "albizco" : "alclean"),
).toLowerCase();
export const brand: BrandConfig = requestedSite === "albizco" ? albizco : alclean;
export const isAlbizco = brand.code === "albizco";

export function brandStorageKey(suffix: string): string {
  return `${brand.code}_${suffix}`;
}

export function applyBrandToDocument(): void {
  const root = document.documentElement;
  root.dataset.brand = brand.code;
  root.style.setProperty("--brand-primary", brand.palette.primary);
  root.style.setProperty("--brand-primary-dark", brand.palette.primaryDark);
  root.style.setProperty("--brand-primary-deep", brand.palette.primaryDeep);
  root.style.setProperty("--brand-primary-rgb", brand.palette.primaryRgb);
  root.style.setProperty("--brand-navy", brand.palette.navy);
  root.style.setProperty("--brand-foreground", brand.palette.foreground);
  root.style.setProperty("--brand-muted", brand.palette.muted);
  root.style.setProperty("--brand-soft", brand.palette.soft);
  root.style.setProperty("--brand-display-font", brand.fonts.display);
  root.style.setProperty("--brand-text-font", brand.fonts.text);
  document.title = `${brand.name} — ${brand.tagline}`;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", brand.palette.primary);
  document.querySelector('meta[name="description"]')?.setAttribute("content", brand.description);
  document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((link) => {
    link.href = brand.logo;
  });
}
