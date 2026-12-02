import { lazy, Suspense, useState, useEffect, useRef } from "react";
import {
  HashRouter as Router,
  Routes,
  Route,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";
const Wishlist = lazy(() => import("./components/Wishlist").then((module) => ({ default: module.Wishlist })));
const ProductsErp = lazy(() => import("./components/ProductsErp").then((module) => ({ default: module.ProductsErp })));
const ProductDetail = lazy(() => import("./components/ProductDetail").then((module) => ({ default: module.ProductDetail })));
const Cart = lazy(() => import("./components/Cart").then((module) => ({ default: module.Cart })));
const TrackingErp = lazy(() => import("./components/TrackingErp").then((module) => ({ default: module.TrackingErp })));
const AccountErp = lazy(() => import("./components/AccountErp").then((module) => ({ default: module.AccountErp })));
const EditProfile = lazy(() => import("./components/EditProfile").then((module) => ({ default: module.EditProfile })));
const HelpSupport = lazy(() => import("./components/HelpSupport").then((module) => ({ default: module.HelpSupport })));
const CheckoutErp = lazy(() => import("./components/CheckoutErp").then((module) => ({ default: module.CheckoutErp })));
const ContactUs = lazy(() => import("./components/ContactUs").then((module) => ({ default: module.ContactUs })));
const AboutUs = lazy(() => import("./components/AboutUs").then((module) => ({ default: module.AboutUs })));
const NotificationInbox = lazy(() => import("./components/NotificationInbox").then((module) => ({ default: module.NotificationInbox })));
const NotificationSettings = lazy(() => import("./components/NotificationSettings").then((module) => ({ default: module.NotificationSettings })));
import { SplashScreen } from "./components/SplashScreen";
import { BottomNav } from "./components/BottomNav";
import { BackendStatus } from "./components/BackendStatus";
import { Toaster } from "./components/ui/sonner";
import { notificationService } from "./lib/notifications";
const HomeErp = lazy(() => import("./components/HomeErp").then((module) => ({ default: module.HomeErp })));
import { Capacitor, registerPlugin } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { toast } from "sonner";
import { authService } from "./lib/auth";
import { getAllowedDeepLinkPath } from "./lib/deep-links";
import { brand, isAlbizco } from "./config/brand";
const QuotationRequest = lazy(() => import("./components/QuotationRequest").then((module) => ({ default: module.QuotationRequest })));
const SupremeOffers = lazy(() => import("./components/SupremeOffers").then((module) => ({ default: module.SupremeOffers })));

type StatusBarStyle = "DARK" | "LIGHT" | "DEFAULT";
interface StatusBarPlugin {
  setOverlaysWebView(options: { overlay: boolean }): Promise<void>;
  setStyle(options: { style: StatusBarStyle }): Promise<void>;
  setBackgroundColor(options: { color: string }): Promise<void>;
}

const StatusBar = registerPlugin<StatusBarPlugin>("StatusBar");

function AppContent() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showSplash, setShowSplash] = useState(true);
  const [showBackendStatus, setShowBackendStatus] = useState(true);
  const didRequestNativeNotifications = useRef(false);
  const notificationRetryTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    if (brand.code !== "alclean" || showSplash || localStorage.getItem("alclean_legacy_reset_notice") !== "pending") return;
    toast.info("Alclean has moved to its new store. Your old cart and wishlist were reset so current prices and options can be loaded safely.", { duration: 7000 });
    localStorage.setItem("alclean_legacy_reset_notice", "shown");
  }, [showSplash]);

  const attemptNativeNotificationSetup = async (trigger: string) => {
    try {
      const currentPermission = await notificationService.checkPermission();
      console.log(`[App] Native notification setup from ${trigger}:`, currentPermission);

      if (currentPermission === "granted") {
        await notificationService.tryRegisterIfPermitted();

        if (!notificationService.getFCMToken()) {
          if (notificationRetryTimeoutRef.current) {
            window.clearTimeout(notificationRetryTimeoutRef.current);
          }

          notificationRetryTimeoutRef.current = window.setTimeout(async () => {
            try {
              await notificationService.tryRegisterIfPermitted();
            } catch (retryError) {
              console.error("[App] Native notification retry failed:", retryError);
            }
          }, 2500);
        }
        return;
      }

      if (currentPermission === "default") {
        const granted = await notificationService.requestPermission();
        if (granted) {
          window.setTimeout(() => {
            const token = notificationService.getFCMToken();
            if (!token) {
              console.warn(
                "[App] Push permission granted but FCM token is not available yet",
              );
            }
          }, 1000);
        }
      }
    } catch (e) {
      console.error("[App] Push permission error:", e);
    }
  };

  const getBackFallbackRoute = (pathname: string) => {
    if (pathname.startsWith("/product/")) return "/products";
    if (pathname === "/edit-profile") return "/account";
    if (pathname === "/notification-settings") return "/notifications";
    if (pathname === "/notifications/settings") return "/notifications";
    if (pathname === "/checkout/success") return "/checkout";
    if (pathname === "/checkout") return "/cart";
    if (pathname === "/contact") return "/account";
    if (pathname === "/about") return "/account";
    if (pathname === "/help-support") return "/account";
    return "/";
  };

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.pathname, location.search]);

  useEffect(() => {
    const initApp = async () => {
      // Initialize notification service
      await notificationService.initialize();

      if (Capacitor.isNativePlatform()) {
        try {
          await StatusBar.setOverlaysWebView({ overlay: false });
          await StatusBar.setStyle({ style: "DARK" });
          await StatusBar.setBackgroundColor({ color: "#ffffffff" });
        } catch (e) {
          console.log("[App] StatusBar setup skipped:", e);
        }
      }

    };

    initApp();

    const timer = setTimeout(() => setShowBackendStatus(false), 10000);
    return () => clearTimeout(timer);
  }, [navigate]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || showSplash) return;
    if (didRequestNativeNotifications.current) return;

    didRequestNativeNotifications.current = true;

    const timer = window.setTimeout(async () => {
      await attemptNativeNotificationSetup("startup");
    }, 600);

    let stateListener: any;

    CapApp.addListener("appStateChange", async ({ isActive }) => {
      if (!isActive) return;

      // iOS can finish permission/token work when the app becomes active again.
      if (Capacitor.getPlatform() === "ios") {
        await attemptNativeNotificationSetup("appStateChange");
      }
    }).then((listener) => {
      stateListener = listener;
    });

    return () => {
      window.clearTimeout(timer);
      if (notificationRetryTimeoutRef.current) {
        window.clearTimeout(notificationRetryTimeoutRef.current);
      }
      stateListener?.remove?.();
    };
  }, [showSplash]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || showSplash) return;

    const isRootRoute = location.pathname === "/";

    const sub = CapApp.addListener("backButton", async () => {
      const mobileMenuOpen = document.querySelector("[data-mobile-menu='open']");
      if (mobileMenuOpen) {
        const closeButton = mobileMenuOpen.querySelector(
          "[data-mobile-menu-close='true']",
        ) as HTMLButtonElement | null;
        closeButton?.click();
        return;
      }

      if (window.history.length > 1 && !isRootRoute) {
        navigate(-1);
        return;
      }

      if (!isRootRoute) {
        navigate(getBackFallbackRoute(location.pathname), { replace: true });
        return;
      }

      try {
        await CapApp.exitApp();
      } catch (error) {
        console.log("[App] exitApp skipped:", error);
      }
    });

    return () => {
      sub.then((listener) => listener.remove());
    };
  }, [location.pathname, navigate, showSplash]);

  // Deep links are navigation hints only and never signal checkout completion.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const sub = CapApp.addListener("appUrlOpen", async ({ url }) => {
      try {
        if (!url) return;

        const path = await getAllowedDeepLinkPath(url);
        if (path) navigate(path, { replace: true });
      } catch (e) {
        console.log("[DeepLink] Failed to parse url:", url, e);
      }
    });

    return () => {
      // @ts-ignore
      sub?.remove?.();
    };
  }, []);

  // Native & Global Notification Toast Handler
  useEffect(() => {
    const handleNotification = (event: any) => {
      const data = event.detail;
      console.log("[App] 🔔 New Notification for Toast:", data);

      if (data && data.title) {
        // Skip toast if we are already on the notification inbox page
        if (window.location.hash.includes("/notifications")) {
          console.log("[App] On notifications page, skipping toast visual");
          return;
        }

        console.log("[App] Triggering Sonner Toast for:", data.title);
        toast(data.title, {
          description: data.body,
          duration: 6000,
          action: {
            label: "View",
            onClick: () => {
              navigate("/notifications");
            },
          },
        });
      }
    };

    window.addEventListener(`${brand.code}-notification-toast`, handleNotification);
    return () =>
      window.removeEventListener(
        `${brand.code}-notification-toast`,
        handleNotification,
      );
  }, [navigate]);

  if (showSplash) return <SplashScreen onFinish={() => setShowSplash(false)} />;

  return (
    <div className="min-h-screen bg-gray-50 app-shell">
      <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
      <Routes>
        <Route path="/" element={<HomeErp />} />
        <Route
          path="/preview_page.html"
          element={<Navigate to="/" replace />}
        />
        <Route path="/products" element={<ProductsErp />} />
        <Route path="/product/:id" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/tracking" element={<TrackingErp />} />
        <Route path="/wishlist" element={<Wishlist />} />
        <Route path="/account" element={<AccountErp />} />
        <Route path="/accounts" element={<Navigate to="/account" replace />} />
        <Route path="/edit-profile" element={<EditProfile />} />
        <Route path="/help-support" element={<HelpSupport />} />
        <Route path="/checkout" element={<CheckoutErp />} />
        <Route path="/quotation" element={isAlbizco ? <QuotationRequest/> : <Navigate to="/" replace />} />
        <Route path="/quote" element={isAlbizco ? <Navigate to="/quotation" replace /> : <Navigate to="/" replace />} />
        <Route path="/checkout/success" element={<Navigate to="/tracking" replace />} />
        <Route path="/contact" element={<ContactUs />} />
        <Route path="/about" element={<AboutUs />} />
        <Route path="/notifications" element={<NotificationInbox />} />
        <Route
          path="/notification-settings"
          element={<NotificationSettings />}
        />
        <Route
          path="/notifications/settings"
          element={<NotificationSettings />}
        />
        <Route path="/supreme-offers" element={<SupremeOffers />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      <BottomNav />
      {/* Removed NotificationPrompt - using only Android system dialog */}
      <Toaster />
      {showBackendStatus && <BackendStatus />}
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
