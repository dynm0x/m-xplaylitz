# m0xplaylitz — Liquid Glass v1.5

Offline-first local music player. No streaming account required.

## v1.5
- Rebuilt responsive pearl Liquid Glass interface for phone and desktop.
- Local audio library, search, playlists, queue, album artwork and recently played.
- Custom Web Audio crossfade with adjustable 1–12 second fade.
- Android/Chrome media-session metadata and supported lock-screen playback actions.
- Music-folder import plus individual audio-file import.
- **Sleep timer:** stop playback after 15, 30, 45, 60 or 90 minutes.
- **Playback speed:** 0.75× through 2×, remembered on the device.
- Light and dark appearance toggle.

## Publish the web app
The root `index.html`, `app.js`, `styles.css`, and `manifest.webmanifest` are the GitHub Pages copy. In repository Settings → Pages, choose Deploy from a branch, `main`, `/(root)`.

## Build Android APK on GitHub
The `www/` folder is the Android app web bundle. The workflow is already placed at `.github/workflows/build-android.yml`.
1. Upload/commit all files and folders from this project to the repository root, merging `www/` and `.github/` folders if they already exist.
2. Open GitHub → Actions → Build m0xplaylitz Android APK.
3. Choose Run workflow, branch `main`, then Run workflow.
4. Open the successful run and download the `m0xplaylitz-v1.5-android-debug` artifact. Extract the ZIP to get `app-debug.apk`.

The workflow generates the Android wrapper during CI and uploads a debug APK. It is not a Play Store-signed release build.

## Notes
- The app stores imported audio and playlists locally in the browser/app storage on that device. A web app cannot automatically scan storage without the user's file/folder picker permission.
- Supported audio formats depend on Android WebView/browser support. MP3, M4A/AAC, WAV, OGG/Opus and FLAC are accepted by the file picker, but codec playback support varies by device.
- Lock-screen notification appearance is controlled by Android, not the app's CSS.
- The stylesheet has been reconstructed because the supplied v1.4 source set did not include `styles.css`; review the preview in GitHub Pages before replacing a live build.
