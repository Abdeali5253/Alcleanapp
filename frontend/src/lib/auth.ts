import { KeychainAccess, SecureStorage } from "@aparajita/capacitor-secure-storage";
import {
  deleteCustomer,
  getCustomer,
  signOutCustomer,
  startMobileAuth,
  updateCustomer,
  verifyMobileAuth,
} from "./storefront";
import { brand, brandStorageKey } from "../config/brand";

export interface User {
  id: string;
  email: string;
  name: string;
  firstName: string;
  lastName: string;
  phone: string;
  mobile: string;
  accessToken: string;
  expiresAt: string;
  authProvider: "mobile";
}

interface StoredSession { user: User; accessToken: string; expiresAt: string }
const SESSION_KEY = brandStorageKey("erp_customer_session_v1");

function toUser(customer: any, token: string, expiresAt: string): User {
  const name = String(customer?.name || "").trim();
  const parts = name.split(/\s+/).filter(Boolean);
  return {
    id: String(customer?.mobile || customer?.mobile_local || ""),
    email: String(customer?.email || ""),
    name,
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
    phone: String(customer?.mobile || ""),
    mobile: String(customer?.mobile || ""),
    accessToken: token,
    expiresAt,
    authProvider: "mobile",
  };
}

class AuthService {
  private user: User | null = null;
  private listeners: Array<(user: User | null) => void> = [];
  private hydrated = false;
  private hydrationPromise: Promise<void>;
  private redirectAfterLogin: string | null = null;

  constructor() { this.hydrationPromise = this.initialize(); }

  private async initialize(): Promise<void> {
    try {
      await SecureStorage.setKeyPrefix(`${brand.code}_`);
      await SecureStorage.setSynchronize(false);
      await SecureStorage.setDefaultKeychainAccess(KeychainAccess.whenUnlockedThisDeviceOnly);
      const stored = (await SecureStorage.get(SESSION_KEY)) as StoredSession | null;
      if (!stored?.accessToken || !stored.user || new Date(stored.expiresAt).getTime() <= Date.now()) {
        await SecureStorage.remove(SESSION_KEY);
        return;
      }
      this.user = { ...stored.user, accessToken: stored.accessToken, expiresAt: stored.expiresAt };
      try {
        const customer = await getCustomer(stored.accessToken);
        this.user = toUser(customer, stored.accessToken, stored.expiresAt);
        await this.persist();
      } catch (error: any) {
        if (error?.code === "signed_out" || error?.status === 401) await this.clearSession();
      }
    } catch (error) {
      console.error("[Auth] Secure session could not be restored", error);
      this.user = null;
    } finally {
      this.hydrated = true;
      this.notify();
    }
  }

  private async persist(): Promise<void> {
    if (!this.user) return;
    await SecureStorage.set(SESSION_KEY, {
      user: this.user,
      accessToken: this.user.accessToken,
      expiresAt: this.user.expiresAt,
    } satisfies StoredSession);
  }

  private async clearSession(): Promise<void> {
    this.user = null;
    await SecureStorage.remove(SESSION_KEY).catch(() => undefined);
    window.dispatchEvent(new CustomEvent(`${brand.code}-before-logout`));
    this.notify();
  }

  private notify(): void { this.listeners.forEach((listener) => listener(this.user)); }
  whenReady(): Promise<void> { return this.hydrationPromise; }
  isHydrated(): boolean { return this.hydrated; }
  subscribe(listener: (user: User | null) => void): () => void {
    this.listeners.push(listener); listener(this.user);
    return () => { this.listeners = this.listeners.filter((entry) => entry !== listener); };
  }
  getUser(): User | null { return this.user; }
  getCurrentUser(): User | null { return this.user; }
  isLoggedIn(): boolean { return Boolean(this.user?.accessToken); }
  getAccessToken(): string | null { return this.user?.accessToken || null; }

  startOtp(mobile: string) { return startMobileAuth(mobile); }

  async verifyOtp(mobile: string, code: string): Promise<User> {
    const result = await verifyMobileAuth(mobile, code, navigator.userAgent.slice(0, 120));
    this.user = toUser(result.customer, result.token, result.expires_at);
    await this.persist();
    this.notify();
    return this.user;
  }

  async logOut(): Promise<void> {
    const token = this.user?.accessToken;
    if (token) await signOutCustomer(token).catch(() => undefined);
    await this.clearSession();
  }

  async updateProfile(updated: User): Promise<void> {
    if (!this.user) throw new Error("Sign in is required");
    const customer = await updateCustomer(this.user.accessToken, {
      name: `${updated.firstName} ${updated.lastName}`.trim(),
      email: updated.email || undefined,
    });
    this.user = toUser(customer, this.user.accessToken, this.user.expiresAt);
    await this.persist();
    this.notify();
  }

  async updateUser(updated: User): Promise<void> { return this.updateProfile(updated); }

  async deleteAccount(): Promise<void> {
    if (!this.user) throw new Error("Sign in is required");
    await deleteCustomer(this.user.accessToken);
    await this.clearSession();
  }

  async handleUnauthorizedResponse(response: Response): Promise<boolean> {
    if (response.status !== 401) return false;
    await this.clearSession();
    return true;
  }

  setRedirectAfterLogin(path: string): void { this.redirectAfterLogin = path; }
  getRedirectAfterLogin(): string | null {
    const path = this.redirectAfterLogin;
    this.redirectAfterLogin = null;
    return path;
  }
}

export const authService = new AuthService();
