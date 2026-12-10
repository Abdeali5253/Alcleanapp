/**
 * Wishlist Service
 * Manages user's favorite products with localStorage persistence
 */

import { brandStorageKey } from "../config/brand";

const WISHLIST_STORAGE_KEY = brandStorageKey("wishlist");

type WishlistSubscriber = (productIds: string[]) => void;

class WishlistService {
  private wishlist: string[] = [];
  private subscribers: WishlistSubscriber[] = [];

  constructor() {
    this.loadWishlist();
  }

  /**
   * Load wishlist from localStorage
   */
  private loadWishlist(): void {
    try {
      const stored = localStorage.getItem(WISHLIST_STORAGE_KEY);
      this.wishlist = stored ? JSON.parse(stored) : [];
    } catch (error) {
      console.error("[Wishlist] Failed to load:", error);
      this.wishlist = [];
    }

    this.notifySubscribers();
  }

  /**
   * Save wishlist to localStorage
   */
  private saveWishlist(): void {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(this.wishlist));
    } catch (error) {
      console.error("[Wishlist] Failed to save:", error);
    }
  }

  /**
   * Add product to wishlist
   */
  addToWishlist(productId: string): void {
    if (!this.wishlist.includes(productId)) {
      this.wishlist.push(productId);
      this.saveWishlist();
      this.notifySubscribers();
    }
  }

  /**
   * Remove product from wishlist
   */
  removeFromWishlist(productId: string): void {
    const index = this.wishlist.indexOf(productId);
    if (index > -1) {
      this.wishlist.splice(index, 1);
      this.saveWishlist();
      this.notifySubscribers();
    }
  }

  /**
   * Toggle product in wishlist
   */
  toggleWishlist(productId: string): boolean {
    const isInWishlist = this.isInWishlist(productId);
    if (isInWishlist) {
      this.removeFromWishlist(productId);
    } else {
      this.addToWishlist(productId);
    }
    return !isInWishlist;
  }

  /**
   * Check if product is in wishlist
   */
  isInWishlist(productId: string): boolean {
    return this.wishlist.includes(productId);
  }

  /**
   * Get all wishlist product IDs
   */
  getWishlist(): string[] {
    return [...this.wishlist];
  }

  /**
   * Get wishlist count
   */
  getCount(): number {
    return this.wishlist.length;
  }

  /**
   * Clear entire wishlist
   */
  clearWishlist(): void {
    this.wishlist = [];
    this.saveWishlist();
    this.notifySubscribers();
  }

  /**
   * Subscribe to wishlist changes
   */
  subscribe(callback: WishlistSubscriber): () => void {
    this.subscribers.push(callback);
    callback([...this.wishlist]);

    return () => {
      const index = this.subscribers.indexOf(callback);
      if (index > -1) {
        this.subscribers.splice(index, 1);
      }
    };
  }

  /**
   * Notify all subscribers
   */
  private notifySubscribers(): void {
    this.subscribers.forEach((callback) => callback([...this.wishlist]));
  }
}

export const wishlistService = new WishlistService();
