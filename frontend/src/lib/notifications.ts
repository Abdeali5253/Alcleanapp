import { Capacitor } from "@capacitor/core";
import {
  nativeNotificationService,
  NativeNotification,
} from "./native-notifications";
import { BACKEND_URL } from "./base-url";
import { authService } from "./auth";
import { brand, brandStorageKey } from "../config/brand";

// Firebase modules will be lazy loaded
let initializeFirebase: any = null;
let requestNotificationPermission: any = null;
let onForegroundMessage: any = null;

// Try to load Firebase modules
const loadFirebaseModules = async () => {
  try {
    const module = await import("./firebase-config");
    initializeFirebase = module.initializeFirebase;
    requestNotificationPermission = module.requestNotificationPermission;
    onForegroundMessage = module.onForegroundMessage;
    return true;
  } catch (e) {
    console.log("[Notifications] Firebase config not available:", e);
    return false;
  }
};

export interface PushNotification {
  id: string;
  title: string;
  body: string;
  type:
    | "order_update"
    | "promotion"
    | "discount"
    | "sale"
    | "new_product"
    | "delivery"
    | "general";
  timestamp: Date;
  read: boolean;
  data?: Record<string, any>;
  imageUrl?: string;
  actionUrl?: string;
}

export interface NotificationSegment {
  id: string;
  name: string;
  description: string;
}

export interface NotificationSettings {
  enabled: boolean;
  orderUpdates: boolean;
  promotions: boolean;
  newProducts: boolean;
  deliveryAlerts: boolean;
}

const NOTIFICATIONS_STORAGE_KEY = brandStorageKey("notifications");
const FCM_TOKEN_STORAGE_KEY = brandStorageKey("fcm_token");
const NOTIFICATION_SETTINGS_KEY = brandStorageKey("notification_settings");
const NOTIFICATION_READ_SIGNATURES_KEY = brandStorageKey("notification_read_signatures");
const NOTIFICATION_HIDDEN_SIGNATURES_KEY =
  brandStorageKey("notification_hidden_signatures");

// Helper functions
const isNativePlatform = () => Capacitor.isNativePlatform();

const hasWebNotificationApi = () =>
  typeof window !== "undefined" &&
  "Notification" in window &&
  typeof Notification !== "undefined";

class NotificationService {
  private fcmToken: string | null = null;
  private notifications: PushNotification[] = [];
  private listeners: ((notifications: PushNotification[]) => void)[] = [];
  private isInitialized = false;
  private readSignatures = new Set<string>();
  private hiddenSignatures = new Set<string>();
  private settings: NotificationSettings = {
    enabled: true,
    orderUpdates: true,
    promotions: true,
    newProducts: true,
    deliveryAlerts: true,
  };

  private getNotificationSignature(notification: {
    title: string;
    body: string;
    type?: string;
    data?: Record<string, any>;
    imageUrl?: string;
  }): string {
    return JSON.stringify({
      title: notification.title,
      body: notification.body,
      type: notification.type || "general",
      orderId: notification.data?.orderId || "",
      productId: notification.data?.productId || "",
      deepLink: notification.data?.deepLink || "",
      discountCode: notification.data?.discountCode || "",
      imageUrl: notification.imageUrl || "",
    });
  }

  private findMatchingNotification(
    target: {
      title: string;
      body: string;
      type?: string;
      timestamp?: Date | number;
      data?: Record<string, any>;
      imageUrl?: string;
    },
    notifications: PushNotification[],
  ): PushNotification | undefined {
    const targetSignature = this.getNotificationSignature(target);
    const targetTime =
      target.timestamp instanceof Date
        ? target.timestamp.getTime()
        : target.timestamp || 0;

    return notifications.find((notification) => {
      if (this.getNotificationSignature(notification) !== targetSignature) {
        return false;
      }

      if (!targetTime) {
        return true;
      }

      const existingTime =
        notification.timestamp instanceof Date
          ? notification.timestamp.getTime()
          : new Date(notification.timestamp).getTime();

      return Math.abs(existingTime - targetTime) < 10 * 60 * 1000;
    });
  }

  private isHiddenNotification(notification: {
    title: string;
    body: string;
    type?: string;
    data?: Record<string, any>;
    imageUrl?: string;
  }): boolean {
    return this.hiddenSignatures.has(this.getNotificationSignature(notification));
  }

  private applyPersistedState(notification: PushNotification): PushNotification {
    const signature = this.getNotificationSignature(notification);
    if (this.readSignatures.has(signature)) {
      return {
        ...notification,
        read: true,
      };
    }

    return notification;
  }

  private persistReadSignature(notification: {
    title: string;
    body: string;
    type?: string;
    data?: Record<string, any>;
    imageUrl?: string;
  }): void {
    this.readSignatures.add(this.getNotificationSignature(notification));
    this.saveNotificationState();
  }

  private persistHiddenSignature(notification: {
    title: string;
    body: string;
    type?: string;
    data?: Record<string, any>;
    imageUrl?: string;
  }): void {
    this.hiddenSignatures.add(this.getNotificationSignature(notification));
    this.saveNotificationState();
  }

  private upsertNotification(notification: PushNotification): void {
    if (this.isHiddenNotification(notification)) {
      return;
    }

    const normalizedNotification = this.applyPersistedState(notification);
    const existing = this.findMatchingNotification(
      {
        ...normalizedNotification,
        timestamp: normalizedNotification.timestamp,
      },
      this.getNotifications(),
    );

    if (existing) {
      if (normalizedNotification.read && !existing.read) {
        this.markAsRead(existing.id);
      }
      return;
    }

    this.addNotification(normalizedNotification);
  }

  constructor() {
    console.log("[Notifications] Service constructor");
    console.log("[Notifications] Platform:", Capacitor.getPlatform());
    console.log("[Notifications] Is Native:", isNativePlatform());
    this.loadNotifications();
    this.loadNotificationState();
    this.loadFCMToken();
    this.loadSettings();
    authService.subscribe((user) => {
      const token = this.getFCMToken();
      if (token) {
        void this.registerTokenWithBackend(token);
      }
      if (user) void this.fetchNotificationHistory();
    });
    window.addEventListener(`${brand.code}-before-logout`, ((event: CustomEvent) => {
      const task = this.unregisterCurrentDevice(event.detail?.accessToken);
      event.detail?.tasks?.push(task);
    }) as EventListener);
  }

  // Initialize notification service (auto-detects platform)
  async initialize(): Promise<boolean> {
    if (this.isInitialized) {
      console.log("[Notifications] Already initialized");
      return true;
    }

    try {
      console.log("[Notifications] Initializing...");

      // Use native notifications on Android/iOS
      if (isNativePlatform()) {
        console.log("[Notifications] Using native notifications");

        try {
          const success = await nativeNotificationService.initialize();
          console.log("[Notifications] Native init result:", success);

          if (success) {
            // Create notification channels on Android (non-blocking)
            nativeNotificationService.createNotificationChannel().catch((e) => {
              console.error("[Notifications] Channel creation failed:", e);
            });

            // Sync token
            this.fcmToken = nativeNotificationService.getFCMToken();
            if (this.fcmToken) {
              this.saveFCMToken(this.fcmToken);
              // Fetch recent notifications from backend
              await this.fetchNotificationHistory();
            }

            // Subscribe to native notification changes
            nativeNotificationService.subscribe((nativeNotifs) => {
              this.syncFromNativeNotifications(nativeNotifs);
            });

            // Subscribe to token changes to fetch notification history
            nativeNotificationService.subscribeToToken(async () => {
              console.log(
                "[Notifications] Token received, fetching notification history",
              );
              await this.fetchNotificationHistory();
            });
          }
        } catch (e) {
          console.error("[Notifications] Native init error:", e);
        }

        this.isInitialized = true;
        return true;
      }

      // Use web notifications
      console.log("[Notifications] Using web notifications");

      const firebaseLoaded = await loadFirebaseModules();
      if (firebaseLoaded && initializeFirebase) {
        try {
          const firebaseApp = initializeFirebase();
          if (!firebaseApp) {
            console.warn("[Notifications] Firebase not available");
            this.isInitialized = true;
            return false;
          }

          // Listen for foreground messages
          if (onForegroundMessage) {
            onForegroundMessage((payload: any) => {
              this.handleIncomingNotification(payload);
            });
          }

          // Try to get existing token and fetch history
          if (requestNotificationPermission) {
            try {
              const token = await requestNotificationPermission();
              if (token) {
                this.fcmToken = token;
                this.saveFCMToken(token);
                await this.registerTokenWithBackend(token);
              }
            } catch (e) {
              console.log("[Notifications] Could not get existing token:", e);
            }
          }
        } catch (e) {
          console.error("[Notifications] Firebase init error:", e);
        }
      }

      this.isInitialized = true;
      console.log("[Notifications] Initialized successfully");
      return true;
    } catch (error) {
      console.error("[Notifications] Initialization failed:", error);
      this.isInitialized = true;
      return false;
    }
  }

  // Sync notifications from native service
  private syncFromNativeNotifications(
    nativeNotifs: NativeNotification[],
  ): void {
    try {
      this.notifications = nativeNotifs
        .map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          type: n.type as PushNotification["type"],
          timestamp: new Date(n.timestamp),
          read: n.read,
          data: n.data,
          imageUrl: n.imageUrl,
        }))
        .filter((notification) => !this.isHiddenNotification(notification))
        .map((notification) => this.applyPersistedState(notification));
      this.notifyListeners();
    } catch (e) {
      console.error("[Notifications] Sync error:", e);
    }
  }

  // Register FCM token with backend
  private async registerTokenWithBackend(token: string): Promise<void> {
    try {
      const user = authService.getUser();
      const response = await fetch(
        `${BACKEND_URL}/api/notifications/register`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-App-Platform": Capacitor.getPlatform(),
            "X-Storefront-Site": brand.code,
            ...(user?.accessToken
              ? { Authorization: `Bearer ${user.accessToken}` }
              : {}),
          },
          body: JSON.stringify({
            token,
            platform: Capacitor.getPlatform(),
            timestamp: new Date().toISOString(),
          }),
        },
      );

      if (response.ok) {
        console.log("[Notifications] Token registered with backend");
      } else {
        console.log("[Notifications] Backend returned:", response.status);
      }
    } catch (error) {
      console.log("[Notifications] Backend not available");
    }
  }

  // Handle incoming web notification
  private handleIncomingNotification(payload: any): void {
    try {
      const notification: PushNotification = {
        id: this.generateId(),
        title:
          payload.notification?.title ||
          payload.data?.title ||
          "New Notification",
        body: payload.notification?.body || payload.data?.body || "",
        type: payload.data?.type || "general",
        timestamp: new Date(),
        read: false,
        data: payload.data,
        imageUrl: payload.notification?.image || payload.data?.imageUrl,
      };

      this.addNotification(notification);

      // Show browser notification if in foreground
      if (
        !isNativePlatform() &&
        hasWebNotificationApi() &&
        Notification.permission === "granted"
      ) {
        new Notification(notification.title, {
          body: notification.body,
          icon: "/logo.png",
          badge: "/logo.png",
          tag: notification.id,
        });
      }
    } catch (e) {
      console.error("[Notifications] Handle incoming error:", e);
    }
  }

  // Add notification to list
  addNotification(notification: PushNotification): void {
    try {
      if (this.isHiddenNotification(notification)) {
        return;
      }

      const normalizedNotification = this.applyPersistedState(notification);
      const existing = this.findMatchingNotification(
        {
          ...normalizedNotification,
          timestamp: normalizedNotification.timestamp,
        },
        this.getNotifications(),
      );
      if (existing) {
        if (normalizedNotification.read && !existing.read) {
          this.markAsRead(existing.id);
        }
        return;
      }

      if (isNativePlatform()) {
        nativeNotificationService.addNotification({
          id: normalizedNotification.id,
          title: normalizedNotification.title,
          body: normalizedNotification.body,
          type: normalizedNotification.type,
          timestamp: normalizedNotification.timestamp.getTime(),
          read: normalizedNotification.read,
          data: normalizedNotification.data,
          imageUrl: normalizedNotification.imageUrl,
        });
        return;
      }

      this.notifications.unshift(normalizedNotification);
      this.saveNotifications();
      this.notifyListeners();
    } catch (e) {
      console.error("[Notifications] Add notification error:", e);
    }
  }

  // Get all notifications
  getNotifications(): PushNotification[] {
    try {
      if (isNativePlatform()) {
        const nativeNotifs = nativeNotificationService.getNotifications();
        return nativeNotifs.map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          type: n.type as PushNotification["type"],
          timestamp: new Date(n.timestamp),
          read: n.read,
          data: n.data,
          imageUrl: n.imageUrl,
        }));
      }
      return [...this.notifications];
    } catch (e) {
      console.error("[Notifications] Get notifications error:", e);
      return [];
    }
  }

  // Get unread count
  getUnreadCount(): number {
    try {
      if (isNativePlatform()) {
        return nativeNotificationService.getUnreadCount();
      }
      return this.notifications.filter((n) => !n.read).length;
    } catch (e) {
      return 0;
    }
  }

  // Mark notification as read
  markAsRead(id: string): void {
    try {
      const target = this.getNotifications().find((notification) => notification.id === id);
      if (target) {
        this.persistReadSignature(target);
      }

      if (isNativePlatform()) {
        nativeNotificationService.markAsRead(id);
        this.syncFromNativeNotifications(nativeNotificationService.getNotifications());
        return;
      }

      const notification = this.notifications.find((n) => n.id === id);
      if (notification) {
        notification.read = true;
        this.saveNotifications();
        this.notifyListeners();
      }
    } catch (e) {
      console.error("[Notifications] Mark as read error:", e);
    }
  }

  // Mark all as read
  markAllAsRead(): void {
    try {
      this.getNotifications().forEach((notification) => {
        this.persistReadSignature(notification);
      });

      if (isNativePlatform()) {
        nativeNotificationService.markAllAsRead();
        this.syncFromNativeNotifications(nativeNotificationService.getNotifications());
        return;
      }

      this.notifications.forEach((n) => (n.read = true));
      this.saveNotifications();
      this.notifyListeners();
    } catch (e) {
      console.error("[Notifications] Mark all as read error:", e);
    }
  }

  // Delete notification
  deleteNotification(id: string): void {
    try {
      const target = this.getNotifications().find((notification) => notification.id === id);
      if (target) {
        this.persistHiddenSignature(target);
      }

      if (isNativePlatform()) {
        nativeNotificationService.deleteNotification(id);
        this.syncFromNativeNotifications(nativeNotificationService.getNotifications());
        return;
      }

      this.notifications = this.notifications.filter((n) => n.id !== id);
      this.saveNotifications();
      this.notifyListeners();
    } catch (e) {
      console.error("[Notifications] Delete notification error:", e);
    }
  }

  // Clear all notifications
  clearAll(): void {
    try {
      this.getNotifications().forEach((notification) => {
        this.persistHiddenSignature(notification);
      });

      if (isNativePlatform()) {
        nativeNotificationService.clearAll();
        this.syncFromNativeNotifications(nativeNotificationService.getNotifications());
        return;
      }

      this.notifications = [];
      this.saveNotifications();
      this.notifyListeners();
    } catch (e) {
      console.error("[Notifications] Clear all error:", e);
    }
  }

  // Subscribe to notification changes
  subscribe(callback: (notifications: PushNotification[]) => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== callback);
    };
  }

  // Check if notifications are enabled
  async checkPermission(): Promise<"granted" | "denied" | "default"> {
    try {
      if (isNativePlatform()) {
        const status = await nativeNotificationService.checkPermission();
        return status === "prompt" ? "default" : status;
      }

      if (!hasWebNotificationApi()) return "denied";
      return Notification.permission;
    } catch (e) {
      console.error("[Notifications] Check permission error:", e);
      return "denied";
    }
  }

  // Request permission
  async requestPermission(): Promise<boolean> {
    console.log(
      "[Notifications] requestPermission called, isNative:",
      isNativePlatform(),
    );

    try {
      if (isNativePlatform()) {
        const granted = await nativeNotificationService.requestPermission();
        console.log("[Notifications] Native permission result:", granted);

        if (granted) {
          // Update FCM token after permission granted
          setTimeout(() => {
            this.fcmToken = nativeNotificationService.getFCMToken();
            if (this.fcmToken) {
              this.saveFCMToken(this.fcmToken);
            }
          }, 1000);
        }
        return granted;
      }

      if (!hasWebNotificationApi()) {
        console.log("[Notifications] Web notification API not available");
        return false;
      }

      const permission = await Notification.requestPermission();
      console.log("[Notifications] Web permission result:", permission);

      if (permission === "granted" && !this.fcmToken) {
        try {
          await loadFirebaseModules();
          if (requestNotificationPermission) {
            const token = await requestNotificationPermission();
            if (token) {
              this.fcmToken = token;
              this.saveFCMToken(token);
              await this.registerTokenWithBackend(token);
            }
          }
        } catch (e) {
          console.error("[Notifications] Token request error:", e);
        }
      }

      return permission === "granted";
    } catch (e) {
      console.error("[Notifications] Request permission error:", e);
      return false;
    }
  }

  // Try to register if permission already granted
  async tryRegisterIfPermitted(): Promise<boolean> {
    if (isNativePlatform()) {
      const registered =
        await nativeNotificationService.tryRegisterIfPermitted();
      if (registered) {
        // Wait a bit for token to arrive via listener
        await new Promise((resolve) => setTimeout(resolve, 2000));
        this.fcmToken = nativeNotificationService.getFCMToken();
        if (this.fcmToken) {
          this.saveFCMToken(this.fcmToken);
        }
      }
      return registered;
    }
    return false;
  }

  // Get FCM token
  getFCMToken(): string | null {
    try {
      if (isNativePlatform()) {
        return nativeNotificationService.getFCMToken();
      }
      return this.fcmToken;
    } catch (e) {
      return null;
    }
  }

  // Get notification settings
  getSettings(): NotificationSettings {
    try {
      if (isNativePlatform()) {
        return nativeNotificationService.getSettings();
      }
      return { ...this.settings };
    } catch (e) {
      return {
        enabled: true,
        orderUpdates: true,
        promotions: true,
        newProducts: true,
        deliveryAlerts: true,
      };
    }
  }

  // Update notification settings
  updateSettings(newSettings: NotificationSettings): void {
    try {
      this.settings = { ...newSettings };
      this.saveSettings();

      if (isNativePlatform()) {
        nativeNotificationService.updateSettings(newSettings);
      }
    } catch (e) {
      console.error("[Notifications] Update settings error:", e);
    }
  }

  // Schedule a local notification (native only)
  async scheduleLocalNotification(options: {
    title: string;
    body: string;
    delayMinutes: number;
    data?: Record<string, any>;
  }): Promise<number | null> {
    try {
      if (!isNativePlatform()) {
        console.warn(
          "[Notifications] Local notifications only available on native platforms",
        );
        return null;
      }

      return await nativeNotificationService.scheduleReminder({
        title: options.title,
        body: options.body,
        delayMinutes: options.delayMinutes,
        extra: options.data,
      });
    } catch (e) {
      console.error("[Notifications] Schedule notification error:", e);
      return null;
    }
  }

  // Cancel a scheduled notification
  async cancelScheduledNotification(id: number): Promise<void> {
    try {
      if (isNativePlatform()) {
        await nativeNotificationService.cancelScheduledNotification(id);
      }
    } catch (e) {
      console.error("[Notifications] Cancel scheduled error:", e);
    }
  }

  // Show immediate local notification (native only)
  async showLocalNotification(
    title: string,
    body: string,
    data?: Record<string, any>,
  ): Promise<void> {
    try {
      if (isNativePlatform()) {
        await nativeNotificationService.showLocalNotification({
          title,
          body,
          extra: data,
        });
      }
    } catch (e) {
      console.error("[Notifications] Show local notification error:", e);
    }
  }

  // Create a test notification
  async sendTestNotification(): Promise<void> {
    console.log("[Notifications] sendTestNotification called");

    try {
      if (isNativePlatform()) {
        await nativeNotificationService.sendTestNotification();
        return;
      }

      this.handleIncomingNotification({
        notification: {
          title: "🎉 Test Notification",
          body: "Push notifications are working! You will receive order updates here.",
        },
        data: {
          type: "general",
        },
      });
    } catch (e) {
      console.error("[Notifications] Send test notification error:", e);
    }
  }

  // Fetch notification history from backend
  private async fetchNotificationHistory(): Promise<void> {
    try {
      const accessToken = authService.getAccessToken();
      if (!accessToken) return;
      const response = await fetch(`${BACKEND_URL}/api/notifications/history`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "X-App-Platform": Capacitor.getPlatform(),
          "X-Storefront-Site": brand.code,
        },
      });
      if (response.ok) {
        const data = await response.json();
        console.log("[Notifications] History data:", data);
        if (data.success && data.notifications) {
          console.log(
            `[Notifications] Found ${data.notifications.length} notifications in history`,
          );
          // Add any missing notifications to inbox
          data.notifications.forEach((notif: any) => {
            const existing = this.notifications.find((n) => n.id === notif.id);
            if (!existing) {
              console.log(
                "[Notifications] Adding notification from history:",
                notif.title,
              );
              this.upsertNotification({
                id: notif.id,
                title: notif.title,
                body: notif.body,
                type: notif.data?.type || "general",
                timestamp: new Date(notif.timestamp),
                read: notif.read || false,
                data: notif.data,
                imageUrl: notif.data?.imageUrl,
              });
            }
          });
          console.log(
            `[Notifications] Fetched ${data.notifications.length} notifications from history`,
          );
        } else {
          console.log(
            "[Notifications] No notifications in history or invalid response",
          );
        }
      } else {
        console.log(
          "[Notifications] History fetch failed:",
          response.status,
          await response.text(),
        );
      }
    } catch (e) {
      console.error("[Notifications] History fetch error:", e);
    }
  }

  // Private methods
  private loadNotifications(): void {
    this.notifications = [];
    localStorage.removeItem(NOTIFICATIONS_STORAGE_KEY);
  }

  async unregisterCurrentDevice(accessToken?: string | null): Promise<void> {
    const token = this.fcmToken ?? nativeNotificationService.getFCMToken();
    if (!token) return;
    try {
      await fetch(`${BACKEND_URL}/api/notifications/unregister`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "X-App-Platform": Capacitor.getPlatform(),
          "X-Storefront-Site": brand.code,
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ token }),
      });
    } finally {
      this.fcmToken = null;
      this.notifications = [];
      localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
      localStorage.removeItem(NOTIFICATIONS_STORAGE_KEY);
      this.notifyListeners();
    }
  }

  private saveNotifications(): void {
    localStorage.removeItem(NOTIFICATIONS_STORAGE_KEY);
  }

  private loadFCMToken(): void {
    this.fcmToken = null;
    localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
  }

  private saveFCMToken(token: string): void {
    this.fcmToken = token;
    localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
  }

  private loadSettings(): void {
    try {
      const stored = localStorage.getItem(NOTIFICATION_SETTINGS_KEY);
      if (stored) {
        this.settings = JSON.parse(stored);
      }
    } catch (error) {
      console.error("[Notifications] Failed to load settings:", error);
    }
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(
        NOTIFICATION_SETTINGS_KEY,
        JSON.stringify(this.settings),
      );
    } catch (error) {
      console.error("[Notifications] Failed to save settings:", error);
    }
  }

  private notifyListeners(): void {
    this.listeners.forEach((callback) => {
      try {
        callback(this.getNotifications());
      } catch (e) {
        console.error("[Notifications] Listener error:", e);
      }
    });

    // Dispatch custom event for components listening on window
    window.dispatchEvent(new CustomEvent(`${brand.code}-notification`));
  }

  private generateId(): string {
    return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private loadNotificationState(): void {
    try {
      const storedReadSignatures = localStorage.getItem(
        NOTIFICATION_READ_SIGNATURES_KEY,
      );
      if (storedReadSignatures) {
        this.readSignatures = new Set(JSON.parse(storedReadSignatures));
      }

      const storedHiddenSignatures = localStorage.getItem(
        NOTIFICATION_HIDDEN_SIGNATURES_KEY,
      );
      if (storedHiddenSignatures) {
        this.hiddenSignatures = new Set(JSON.parse(storedHiddenSignatures));
      }
    } catch (error) {
      console.error("[Notifications] Failed to load notification state:", error);
    }
  }

  private saveNotificationState(): void {
    try {
      localStorage.setItem(
        NOTIFICATION_READ_SIGNATURES_KEY,
        JSON.stringify(Array.from(this.readSignatures)),
      );
      localStorage.setItem(
        NOTIFICATION_HIDDEN_SIGNATURES_KEY,
        JSON.stringify(Array.from(this.hiddenSignatures)),
      );
    } catch (error) {
      console.error("[Notifications] Failed to save notification state:", error);
    }
  }
}

// Export singleton instance
export const notificationService = new NotificationService();

// Export types
export type { NotificationSegment as NotificationSegmentType };
