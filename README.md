# m0xplaylitz — Liquid Glass v1.4 (Web + Android)

The root files publish the web app through GitHub Pages. The `www/` folder is the bundled copy used by Capacitor to build the Android app.

## Web publishing
Keep the repository's GitHub Pages source set to branch `main`, folder `/(root)`.

## Android APK
See [README-ANDROID.md](README-ANDROID.md). Commit the Capacitor files and run **Actions → Build m0xplaylitz Android APK → Run workflow**. Download the resulting debug APK from the workflow artifact.

## Features
- Pearl Liquid Glass player UI.
- Local audio library, album artwork and playlists.
- Custom Web Audio crossfade.
- Media Session API metadata and playback actions where supported.
- Music folder import on the web; on Android WebView, choose multiple audio files from the device's `Music` folder using the native picker.
