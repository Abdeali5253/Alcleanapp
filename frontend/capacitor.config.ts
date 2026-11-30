import type { CapacitorConfig } from "@capacitor/cli";

const isAlbizco = process.env.CAPACITOR_APP_BRAND === "albizco";
const brand = isAlbizco
  ? { appId: "com.albizco.app", appName: "Albizco", webDir: "dist-albizco", color: "#C8262F", nativeSuffix: "-albizco" }
  : { appId: "com.alclean.app", appName: "AlClean", webDir: "dist", color: "#6DB33F", nativeSuffix: "" };

const config: CapacitorConfig = {
  appId: brand.appId,
  appName: brand.appName,
  webDir: brand.webDir,
  // Native bridge responses can contain credentials such as FCM tokens.
  // Never serialize plugin payloads to device logs in any build configuration.
  loggingBehavior: "none",
  server: {
    androidScheme: "https", // Changed to HTTPS to allow secure deep links
    iosScheme: "capacitor", // WKWebView requires a custom local scheme on iOS.
  },
  plugins: {
    StatusBar: {
      overlaysWebView: false,
      style: "DARK",
      backgroundColor: "#ffffffff",
    },
    FirebaseMessaging: {
      presentationOptions: ["badge", "sound", "alert"],
    },
    LocalNotifications: {
      iconColor: brand.color,
      sound: "default",
    },
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: brand.color,
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
    },
  },
  android: {
    path: `android${brand.nativeSuffix}`,
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    path: `ios${brand.nativeSuffix}`,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
