# Converting This Project ZIP to an Android APK

## Why Converting the Preview URL (`https://...`) Causes the Same Error
- If you paste the AI Studio `https://` preview link into a URL-to-APK converter, Chrome's WebView still runs on a remote `https://` origin and blocks local `ws://192.168.x.x` / `http://192.168.x.x` Smart TV connections.
- Always build from the **pre-built offline `/www/` folder** included in this project (no Node server or `https://` cloud URL needed).

## Option 1: Direct Zip-to-APK (WebIntoApp / Website2APK / AppsGeyser / VoltBuilder)
1. If you modified code, regenerate `/www/` first:
   ```bash
   npm install
   npm run build:apk
   ```
2. Choose what to zip based on your converter:
   - **HTML/Website Zip-to-APK tools** (expect `index.html` at zip root): zip the **contents inside `/www/`** (`www/index.html`, `www/main.js`, `www/styles.css`, fonts, manifest).
   - **Cordova / VoltBuilder / PhoneGap**: zip **`www/` + `config.xml`** together (`config.xml` already sets `http://localhost`, `usesCleartextTraffic="true"`, and Android Wi-Fi permissions).

## Option 2: Capacitor + Native Android Bridge (ADB `:5555`, Tizen, WebOS, Roku)
1. Ensure `/www/` is built (`npm run build:apk`).
2. Add Android platform and copy native LAN bridge:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   ```
3. Copy `android_apk/AndroidManifest.xml`, `android_apk/network_security_config.xml` (into `res/xml/`), and `android_apk/MainActivityBridge.kt`, then build APK in Android Studio (`Build -> Build APK(s)`).

## Option 3: Standalone Flutter APK (`/flutter_app/`)
```bash
cd flutter_app
flutter pub get
flutter build apk --release
```
Install `build/app/outputs/flutter-apk/app-release.apk` on your Android phone connected to the same Wi-Fi as your Smart TV.
