import { Product, ProductVariant } from "../types/storefront";
import { brand, brandStorageKey } from "../config/brand";

export interface CartItem {
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

const CART_STORAGE_KEY = brandStorageKey("erp_cart_v1");
const LEGACY_MIGRATION_KEY = brandStorageKey("erp_storage_migrated_v1");

class CartService {
  private items: CartItem[] = [];
  private listeners: Array<(items: CartItem[]) => void> = [];

  constructor() {
    this.migrateLegacyStorage();
    this.load();
    window.addEventListener(`${brand.code}-before-logout`, () => this.clearCart());
  }

  private migrateLegacyStorage(): void {
    if (brand.code !== "alclean") return;
    if (localStorage.getItem(LEGACY_MIGRATION_KEY) === "complete") return;
    const hadLegacyData = Boolean(localStorage.getItem("alclean_cart") || localStorage.getItem("alclean_wishlist"));
    Object.keys(localStorage)
      .filter((key) =>
        key === "alclean_cart" ||
        key === "alclean_checkout_id" ||
        key === "alclean_wishlist" ||
        key.startsWith("alclean_wishlist_") ||
        key.startsWith("alclean_products_cache"),
      )
      .forEach((key) => localStorage.removeItem(key));
    if (hadLegacyData) localStorage.setItem("alclean_legacy_reset_notice", "pending");
    localStorage.setItem(LEGACY_MIGRATION_KEY, "complete");
  }

  private load(): void {
    try {
      const parsed = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || "[]");
      this.items = Array.isArray(parsed)
        ? parsed.filter(
            (item) =>
              item?.product?.handle &&
              item?.variant?.code &&
              Number.isInteger(item.quantity) &&
              item.quantity > 0,
          )
        : [];
    } catch {
      this.items = [];
    }
  }

  private save(): void {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(this.items));
    this.listeners.forEach((listener) => listener(this.getItems()));
  }

  subscribe(listener: (items: CartItem[]) => void): () => void {
    this.listeners.push(listener);
    listener(this.getItems());
    return () => { this.listeners = this.listeners.filter((entry) => entry !== listener); };
  }

  getItems(): CartItem[] { return this.items.map((item) => ({ ...item })); }
  getItemCount(): number { return this.items.reduce((sum, item) => sum + item.quantity, 0); }
  getTotal(): number { return this.items.reduce((sum, item) => sum + item.variant.price * item.quantity, 0); }

  addToCart(product: Product, quantity = 1, selectedVariant?: ProductVariant): void {
    const variant = selectedVariant || product.variants.find((entry) => entry.available) || product.variants[0];
    if (!variant?.code || !variant.available) throw new Error("Select an available option first");
    const qty = Math.max(1, Math.floor(Number(quantity) || 1));
    const existing = this.items.find((item) => item.variant.code === variant.code);
    const nextQuantity = (existing?.quantity || 0) + qty;
    if (variant.availableQty != null && nextQuantity > variant.availableQty) throw new Error(`Only ${variant.availableQty} available`);
    if (existing) existing.quantity = nextQuantity;
    else this.items.push({ product, variant, quantity: qty });
    this.save();
  }

  updateQuantity(code: string, quantity: number): void {
    const item = this.items.find((entry) => entry.variant.code === code || entry.product.id === code);
    if (!item) return;
    if (quantity <= 0) this.items = this.items.filter((entry) => entry !== item);
    else {
      if (item.variant.availableQty != null && quantity > item.variant.availableQty) throw new Error(`Only ${item.variant.availableQty} available`);
      item.quantity = Math.floor(quantity);
    }
    this.save();
  }

  removeFromCart(code: string): void {
    this.items = this.items.filter((item) => item.variant.code !== code && item.product.id !== code);
    this.save();
  }

  clearCart(): void { this.items = []; this.save(); }
  clearCheckout(): void { this.clearCart(); }
}

export const cartService = new CartService();
