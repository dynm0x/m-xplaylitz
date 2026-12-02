# m0xplaylitz — Liquid Glass v1.3

A local-first music player with a bright Liquid Glass interface.

## Publish with GitHub Pages
1. Upload the contents of this folder to the root of your GitHub repository.
2. In **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/(root)`.
3. Open the GitHub Pages URL in Chrome.

## Use
- Tap **Add music** to select audio files or **Browse library** to select a music folder.
- Selected audio files and cover images are stored in this browser's IndexedDB library on this device.
- Use the tabs to browse all music, recent tracks, and playlists.
- Crossfade can be switched on with the green/grey button. Choose a fade duration from 1–12 seconds. For a real transition, add at least two playable tracks.
- Crossfade uses the Web Audio API and works while the page is active; mobile browsers may restrict background playback when the tab is suspended.

## Album artwork
- Automatic embedded cover extraction supports MP3 files with ID3v2 APIC (v2.3/v2.4) or PIC (v2.2) artwork frames.
- Existing MP3s without a saved cover are rescanned automatically when the app opens after this update.
- If a file has no supported embedded artwork (including some M4A/other formats), play it and use **Add cover art** to select a JPG, PNG, or WebP image manually.
- Album art appears in Now Playing, the mini-player, and library/queue thumbnails.

## Version 1.3 fixes
- Replaced the invisible-checkbox toggle with a real touch-friendly button switch.
- The switch now updates its visual ON/OFF state and saved preference immediately.
- Reworked crossfade scheduling and two-deck gain ramps.
- Added missing track thumbnail rendering.
- Improved MP3 embedded-art parsing and rescanning of existing library entries.

This is a web app/PWA-ready source project, not a signed Android APK.
