# Offline Wi-Fi Smart TV Remote Control (Flutter)

100% offline local-LAN Smart TV remote control supporting **Android TV / Google TV** (ADB over TCP port `5555` & Android TV Remote v2 port `6466`), **Samsung Tizen** (`ws://TV_IP:8001`), and **LG WebOS** (`ws://TV_IP:3000`).

---

## Step 1: Enable Local Network Control on Your Smart TV

### Android TV / Google TV (Sony, Xiaomi/Mi, TCL, OnePlus, Vu, Realme, Hisense)
1. Connect both your **phone** and **Smart TV** to the **same Wi-Fi router** (no internet required).
2. On the TV, open **Settings -> System -> About**.
3. Click **Android TV OS build** (or Build Number) **7 times** until *"You are now a developer"* appears.
4. Go back to **Settings -> System -> Developer options**.
5. Enable **USB debugging** and **Network debugging / ADB over Wi-Fi** (port `5555`).
6. Open this app on your phone, select your discovered TV (or enter its LAN IP from *Settings -> Network -> IP address*), and tap **Allow** on the TV's *"Allow network debugging?"* prompt (check *"Always allow from this computer"*).

### Samsung Tizen Smart TV
1. Open **Settings -> General -> External Device Manager -> Device Connection Manager**.
2. Set **Access Notification** to *First Time Only* and accept the pairing prompt on the TV screen.

### LG WebOS Smart TV
1. Open **Settings -> Network -> Wi-Fi Connection** (note the TV's local IP).
2. Enable **LG Connect Apps** under *Settings -> Network*.
3. When connecting on port `3000`, click **Accept** on the TV prompt once; the app saves the returned `client-key` locally via `shared_preferences`.

---

## Step 2: Build & Install the Release APK

```bash
# 1. Create a standard Flutter wrapper or copy flutter_app/ into a Flutter project
flutter pub get

# 2. Verify zero analyzer issues
flutter analyze

# 3. Build a signed/release split APK for physical phones
flutter build apk --release --split-per-abi

# 4. Install directly onto a connected Android phone
flutter install --release
```

The release APKs will be generated at:
`build/app/outputs/flutter-apk/app-arm64-v8a-release.apk`
