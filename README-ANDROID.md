# Build m0xplaylitz v1.4 as an Android APK

This repository keeps the GitHub Pages website at the repository root and also includes a Capacitor Android wrapper. The Android build loads the same Liquid Glass app from `www/`.

## Build the APK on GitHub using a phone

1. Upload/commit all files and folders from this project into the root of your existing `m-xplaylitz` repository. Keep the existing root website files so GitHub Pages continues to work.
2. On GitHub, open **Actions**.
3. Select **Build m0xplaylitz Android APK**.
4. Tap **Run workflow** and confirm.
5. Wait for the workflow to finish with a green check.
6. Open the completed workflow run and download the artifact named `m0xplaylitz-v1.4-android-debug`.
7. Extract the artifact ZIP and install `app-debug.apk` on your Android phone. If Android asks, allow installation from that browser/file manager.

This workflow builds a **debug APK** for testing. It is not a Play Store-signed release APK.

## What is included

- Capacitor 6 Android wrapper (`com.dynm0x.m0xplaylitz`).
- Existing Liquid Glass web player bundled locally in the APK.
- Existing IndexedDB/localStorage library and playlists.
- Existing Web Audio crossfade and Media Session API code.
- On Android, the Music-folder button opens the native multi-file picker; navigate into the device's `Music` folder and select the tracks you want. Android's picker does not expose the browser's directory-upload interface, so this is a user-selected multi-file import, not an automatic scan of the folder.

## Important platform notes

- The Android notification/lock-screen controls depend on Android System WebView support for the Media Session API and device settings. The app's own interface remains Liquid Glass; Android controls are drawn by the operating system and cannot be forced to look like the app's glass UI.
- This workflow produces a debug APK. A signed release APK/AAB requires a release keystore and securely configured GitHub Actions secrets.
- Do not clear app storage if you want to preserve the local music library and playlists.
