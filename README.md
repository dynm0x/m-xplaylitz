# m0xplaylitz v1.7 — Liquid Glass Audio Update

Offline-first Android music player source project. This package preserves the existing local library and dual-deck custom crossfade engine, and adds a full-screen Liquid Glass player, local synchronized LRC lyrics, and a 3-band Web Audio equalizer.

## v1.7 updates
- Full-screen Now Playing view with blurred artwork backdrop, glass controls, seek bar and responsive layout.
- Import timestamped `.lrc` lyrics from the device; lines follow the active playback position.
- 3-band bass / mid / treble equalizer using Web Audio low-shelf, peaking and high-shelf filters. Settings persist locally.
- Refined translucent glass surfaces, borders, reflections and floating mini-player styling.
- Preserves local audio import, playlists, queue, custom 1–12 second crossfade, playback speed, sleep timer and Android media-session actions from v1.5.

## Build the Android APK with GitHub Actions
1. Extract this ZIP.
2. Upload **the contents** of the `m0xplaylitz-v1.7` folder to the root of your GitHub repository (merge the `.github` folder when prompted).
3. Commit and push to the `main` branch, or open **Actions → Build m0xplaylitz Android APK → Run workflow**.
4. Wait for the workflow to finish successfully.
5. Open the run, download `m0xplaylitz-v1.7-android-debug`, extract it, and install `app-debug.apk` on your Android phone. Allow installation from your browser/file manager if Android asks.

The workflow creates the Capacitor Android wrapper in CI and builds a debug APK. It is not a Play Store-signed release.

## GitHub Pages (optional)
The root `index.html`, `app.js`, `styles.css`, and `manifest.webmanifest` are also the web/PWA version. In repository Settings → Pages, choose Deploy from a branch, `main`, `/(root)`.

## Using lyrics and EQ
- Start a song, open **Expand player**, then tap **+ LRC** to select a matching `.lrc` file. Lyrics are synchronized by their timestamps while the song plays.
- Adjust Bass, Mid and Treble in the expanded player. The equalizer uses browser/WebView Web Audio processing and saves the chosen gains on the device.

## Important compatibility notes
- Music stays local to this app/browser storage. Import audio with the file picker or choose the device's Music folder; Android does not allow a web app to silently scan all storage.
- Playback formats depend on Android WebView codec support. Accepted extensions are not a guarantee that every device can decode every codec.
- This release does **not** claim bit-perfect ALAC 24-bit/192 kHz, licensed Dolby Atmos rendering, or studio-grade vocal isolation. Those require dedicated native decoders, supported output hardware and/or licensed DSP. No fake toggles are included for those features.
- Lyrics are loaded from a user-selected local `.lrc` file; automatic online lyric fetching is not included.
- Android lock-screen and notification appearance is controlled by the operating system, not the app's CSS.
