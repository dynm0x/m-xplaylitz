# m0xplaylitz v2.1.5

Liquid Glass offline music player. This release focuses on portrait Android edge-to-edge layout, selective Music/Download folder selection, four-tab navigation, a full-screen player, and dual-deck crossfade.

## v2.1.5 highlights
- Portrait-first responsive layout for 1080 × 2436 logical design target; no fixed-width layout.
- Transparent status and navigation bars with native status icon switching.
- Four-tab navigation: Home, Search Center, Playlists, Settings.
- Gesture navigation stays inside the app; Full Player dismisses with a downward swipe.
- Selective Music/Download subfolder scan through Android MediaStore.
- Dual HTML audio decks with Web Audio gain nodes and 500 ms crossfade checks.
- Glass ruby vinyl icon and animated intro wordmark.
- Android native bridge and plugin source are Kotlin under `android-plugin/`.

## Android build
The GitHub Actions workflow builds a debug APK. Copy `android-plugin/MainActivity.kt` and `MusicScannerPlugin.kt` into `android/app/src/main/java/com/dynm0x/m0xplaylitz/` after `npx cap add android`, and merge the manifest permissions / activity attribute from `android-plugin/AndroidManifest.xml` into the generated manifest. The repository workflow performs the native source copy automatically.

Run:
```bash
npm install
npm run sync
npx cap add android
npx cap sync android
```

The provided Android manifest is a reference full activity manifest for the Capacitor app; preserve any Capacitor-generated provider and metadata entries when merging it.
