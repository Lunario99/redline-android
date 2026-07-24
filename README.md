# Redline — Android app

The **Redline** workout planner packaged as a native Android app with
[Capacitor](https://capacitorjs.com/). The whole web app is bundled inside the
APK, so it runs fully offline. Live heart-rate is wired to a **native Bluetooth
plugin** (not Web Bluetooth), so a chest strap / watch connects from inside the
app just like it would in Chrome.

## Get the APK (GitHub Actions — no Android tools needed)

1. Push this project to a GitHub repository (branch `main`).
2. Open the repo's **Actions** tab → the **Build Android APK** workflow runs
   automatically (you can also trigger it manually with **Run workflow**).
3. When it finishes (~5 min), open the run and download the **`redline-debug-apk`**
   artifact. Inside is `app-debug.apk`.

### Install it on your phone

1. Copy `app-debug.apk` to your phone (email, Drive, USB, whatever).
2. Tap it. Android will ask you to allow **"Install unknown apps"** for the app
   you opened it from (your browser or file manager) — allow it once.
3. Redline installs like any app, with its own icon. No internet needed after that.

> This is a **debug** build, signed with the standard Android debug key. That's
> perfectly fine for installing on your own phone; it just can't be published to
> the Play Store as-is.

## Heart-rate strap

- Start a workout → **Connect strap**. Android will show a scan dialog; pick your
  device (any standard **BLE Heart Rate** strap: Polar, Wahoo, Garmin HRM, Coospo,
  most chest belts). First time, Android asks for **Nearby devices / Bluetooth**
  permission — allow it.
- **Demo pulse** and **Manual** entry are always available as fallbacks.

## Project layout

| Path | What it is |
|------|-----------|
| `www/index.html` | The Redline app (ported from the standalone artifact). |
| `www/native-ble.js` | Bundled native-Bluetooth shim, exposed as `window.RedlineBLE`. |
| `src/ble-shim.js` | Source for that shim (`@capacitor-community/bluetooth-le`). |
| `tools/port-html.js` | Regenerates `www/index.html` from the source artifact. |
| `tools/gen-assets.js` | Regenerates the app icon + splash source images. |
| `capacitor.config.json` | App id (`com.redline.workout`), name, plugin config. |
| `android/` | The generated native Android project. |
| `.github/workflows/build-apk.yml` | Cloud build that produces the APK. |

## Rebuilding locally (optional — needs Android Studio / JDK 21)

```bash
npm ci
npm run sync                 # builds the BLE shim + copies web assets into android/
cd android && ./gradlew assembleDebug
# -> android/app/build/outputs/apk/debug/app-debug.apk
```

## Updating the app after you change the original

The source of truth is the standalone `redline-workout-app.html`. After editing it:

```bash
node tools/port-html.js /path/to/redline-workout-app.html
npm run build:shim           # only if you changed src/ble-shim.js
```

Then commit and push — CI builds a fresh APK.

## What changed vs. the web version

The app is byte-for-byte the same except for the Bluetooth path: `connectBluetooth()`
now routes through the native plugin when running inside the app
(`window.RedlineBLE.isNative`), and falls back to Web Bluetooth in a plain browser.
Everything else — routines, program generator, progress charts, diet, water,
favorites, localStorage persistence — is unchanged.
