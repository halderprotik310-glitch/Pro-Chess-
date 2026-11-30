# PRO CHESS GAME BY PROTIK — Production Deployment & Android Build Guide

## 1. Live Backend & Website Deployment

- **Development Preview URL**: `https://ais-dev-igk5wfatd2utgvjyrw5t53-776464319854.asia-southeast1.run.app`
- **Production / Shared URL**: `https://ais-pre-igk5wfatd2utgvjyrw5t53-776464319854.asia-southeast1.run.app`

### Required Server Environment Secrets (Never place in frontend or Android APK)
Set these in your hosting environment (**Settings > Secrets** or Cloud Run / Docker env vars):

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Google Gemini API key (requires billing enabled for `gemini-nano-banana-2.1` / `gemini-3.1-flash-lite-image` image generation) |
| `SESSION_SECRET` | Random 32+ byte secret used to sign server-issued AdMob SSV payloads |
| `ADMIN_PASSCODE` | Initial administrator password (min 8 chars) if bootstrapping via environment |
| `PORT` | HTTP listening port (defaults to `3000`) |

### Local / Container Production Run
```bash
npm ci
npm run build
NODE_ENV=production npm start
```
Or deploy directly with the included `Dockerfile` (mount `/app/data` for SQLite persistence).

---

## 2. Android Studio Project & Release APK / AAB Build

The complete Android Studio project is located in `/android`:

- **Application ID**: `com.protik.prochess`
- **App Name**: `PRO CHESS GAME BY PROTIK`
- **Debug Build**: Connects to Development URL and automatically uses Google AdMob **Test App ID** (`ca-app-pub-3940256099942544~3347511713`) and Test Banner (`ca-app-pub-3940256099942544/6300978111`).
- **Release Build**: Connects to Live Production URL (`https://ais-pre-igk5wfatd2utgvjyrw5t53-776464319854.asia-southeast1.run.app`) and uses Protik's preserved Production AdMob App ID (`ca-app-pub-5166694059080293~4669749929`) and Banner Unit (`ca-app-pub-5166694059080293/4122955018`).

### Step A: Create a Release Signing Keystore
```bash
keytool -genkey -v -keystore android/app/prochess-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias prochess_key
```
Copy `android/app/keystore.properties.example` to `android/app/keystore.properties` and enter your keystore credentials (never commit `keystore.properties` or `.jks` files).

### Step B: Build Signed Release APK & Play Store AAB
In Android Studio, open the `android/` directory and let Gradle sync, or run from `android/` (with JDK 17 + Android SDK 35 installed):

```bash
# Build signed Release APK
./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk

# Build signed Google Play Android App Bundle (AAB)
./gradlew bundleRelease
# Output: android/app/build/outputs/bundle/release/app-release.aab
```

### Step C: AdMob SSV Webhook Verification
In your Google AdMob console, configure your Rewarded Ad Unit's **Server-Side Verification (SSV) Callback URL** to:
`https://ais-pre-igk5wfatd2utgvjyrw5t53-776464319854.asia-southeast1.run.app/api/ads/ssv-callback`
