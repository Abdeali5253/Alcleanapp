# Alclean and Albizco Mobile Backends

The repository contains the restored Alclean mobile app, a complete Albizco-branded app, and a shared brand-isolated backend. Both apps use the same allowlisted ERP gateway while keeping their sessions, carts, caches, notifications, native projects, and credentials separate.

## Architecture

- `frontend/`: React, Vite, Capacitor, secure customer-token storage, and Firebase Cloud Messaging.
- `backend/`: Express allowlist proxy. It holds the private ERP application keys and exposes only the routes used by the app.
- `API_V1.md`: upstream ERP API contract.

Released Alclean clients continue sending `X-Alclean-Platform: ios|android` and default to the Alclean storefront. New clients should send `X-App-Platform: ios|android` and `X-Storefront-Site: alclean|albizco`. The proxy selects the exact site/channel ERP key, and customer account bearer tokens are translated into the upstream JSON body.

## Configuration

Frontend (`frontend/.env`):

```env
VITE_BACKEND_URL=http://localhost:3001
VITE_APP_VERSION=1.1.0
```

The Albizco build is selected by `frontend/.env.albizco` and outputs to `frontend/dist-albizco`. Its public identity comes from `frontend/src/config/brand.ts`; ERP application keys remain backend-only.

Backend (`backend/.env`):

```env
ALCLEAN_ERP_API_BASE_URL=https://albizco.s4.3dm-sols.com/api/v1/
ALCLEAN_ERP_IOS_KEY=replace-with-ios-key
ALCLEAN_ERP_ANDROID_KEY=replace-with-android-key
# Optional and accepted only outside production:
ALCLEAN_ERP_TEST_KEY=replace-with-test-key

ALBIZCO_ERP_API_BASE_URL=https://albizco.s4.3dm-sols.com/api/v1/
ALBIZCO_ERP_IOS_KEY=replace-with-albizco-ios-key
ALBIZCO_ERP_ANDROID_KEY=replace-with-albizco-android-key
# Optional and accepted only outside production:
ALBIZCO_ERP_TEST_KEY=replace-with-albizco-test-key

# Random high-entropy value used to HMAC customer mobile identities for push routing.
ALCLEAN_NOTIFICATION_IDENTITY_SECRET=replace-with-random-secret

FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY=your-private-key
FIREBASE_CLIENT_EMAIL=your-client-email
TRACKING_ASSIGNMENTS_URL=https://app.albizco.com/end_points/get_tracking.php?company_type=Alclean
TRACKING_NOTIFICATIONS_ENABLED=true
TRACKING_NOTIFICATION_CRON=0 12,17 * * *
TRACKING_NOTIFICATION_TIME_ZONE=Asia/Karachi
PORT=3001
ALLOWED_ORIGINS=http://localhost:3000
```

Never put ERP keys in a `VITE_` variable or a mobile binary.

## Albizco Backend Contract

Albizco calls the same `/api/storefront/v1` routes with these headers:

```http
X-Storefront-Site: albizco
X-App-Platform: ios
```

The allowlist includes catalogue, collections, search, pages/blogs, delivery quotes, COD orders, order changes, abandoned baskets, plans, OTP accounts, guest tracking, reseller validation and `POST /quotations`. It intentionally does not expose `GET orders/{number}` or `POST orders/{number}/payment` to a mobile client.

`GET /health` reports `services.erp.sites.alclean.configured` and `services.erp.sites.albizco.configured` independently. Albizco credentials are optional until its frontend testing begins; partially configured Albizco iOS/Android keys are rejected in production.

## Required ERP Account Routes

The supplied API contract must expose these authenticated routes before release:

- `POST account/update` with `{ "token", "customer": { "name", "email" } }`.
- `POST account/delete` with `{ "token", "confirm": true }`; it must revoke active customer tokens.

WhatsApp delivery for `auth/start` must also be enabled.

## Development

```bash
npm run install:all
npm run dev
```

Validation:

```bash
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix backend test
npm run build
```

After deployment, verify each configured site/channel without placing an order:

```bash
npm --prefix backend run verify:deployment -- https://api.example.com alclean android
npm --prefix backend run verify:deployment -- https://api.example.com albizco ios
```

Native synchronization:

```bash
npm --prefix frontend run android:build
npm --prefix frontend run ios:build
```

## Albizco App

Albizco intentionally shares the proven Alclean React/Capacitor experience, but uses its own website-derived logo, Bricolage/Inter typography, red/navy palette, catalogue copy, business quotation flow, bundle ID, deep links, and native assets.

```bash
# Web development and production build
npm --prefix frontend run dev:albizco
npm run build:albizco

# Synchronize the already-created native projects
npm --prefix frontend run albizco:android:sync
npm --prefix frontend run albizco:ios:sync
```

Native projects and release identity:

- Android: `frontend/android-albizco`, package `com.albizco.app`.
- iOS: `frontend/ios-albizco`, bundle ID `com.albizco.app`.
- Android builds require JDK 21 with the installed Android SDK.
- Add the Albizco Firebase files at `frontend/android-albizco/app/google-services.json` and `frontend/ios-albizco/App/App/GoogleService-Info.plist` before push-notification testing.
- Configure `ALBIZCO_ERP_IOS_KEY` and `ALBIZCO_ERP_ANDROID_KEY` in the backend secret manager before live catalogue and checkout testing.

For verified links, publish the Albizco templates in `deployment/associations/albizco` under `https://albizco.com/.well-known/` after replacing the Apple Team ID and Play signing fingerprint placeholders.

## Commerce Rules

- Cart lines use ERP variant `code`, allowing one product page to contain every size, fragrance, or equipment option.
- Cart and checkout prices come from `delivery-quote`; cached product prices are never used to place an order.
- COD is the only enabled payment mode.
- One checkout reference is generated and reused for retries, making order submission idempotent.
- Guest tracking requires both order number and mobile. Signed-in history uses the secure mobile-OTP customer token.
- Catalogue GETs honor upstream `ETag` and `Cache-Control`; quotes, customer data, and orders are not cached.

## Release Note

This is a hard cutover. Shopify-era carts, wishlists, checkout IDs, product caches, and sessions are cleared once on upgrade. Previously installed app versions that depend on the removed Shopify backend contracts are not supported after deployment.

Private software — Alclean and Albizco.
