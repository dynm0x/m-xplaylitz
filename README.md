# m0xplaylitz

A local-first music player with a bright Liquid Glass interface inspired by the supplied references.

## Run it
1. Extract the ZIP.
2. Open `index.html` in a modern browser (Chrome recommended).
3. Tap **Add music** to choose audio files, or **Browse library** to select a music folder.
4. Your selected audio files are stored in this browser's IndexedDB library for later sessions on the same browser/device.

For best results, run it from a local web server or deploy the folder to GitHub Pages. Browsers may restrict some features when opening files directly with `file://`.

## Features
- Local audio library (no streaming service)
- Search, recently played, queue
- Play/pause, previous/next, shuffle and repeat
- Seek and volume controls
- Custom crossfade duration (1–12 seconds), using Web Audio gain ramps
- Responsive dark glass UI and light appearance toggle

## Notes
- This is a web app/PWA-ready source project, not a signed Android APK.
- Crossfade works while the page is open and the browser allows background audio. Mobile browsers may pause audio when the tab is suspended.
- The initial version uses embedded browser metadata for title/duration and a generated visual cover when no artwork is available.


### v1.1.1 hotfix
- Fixed the custom crossfade toggle hit area on touch screens.
- Improved the ON/OFF switch styling and focus feedback.


### Album artwork
The player reads embedded ID3 album art (APIC/PIC) from MP3 files automatically. If a file has no embedded cover, play it and use **Add cover art** under the track details to choose an image from your phone. Cover images are stored locally in the browser library.

### Crossfade
The crossfade setting is remembered on this device. Enable it in the Custom crossfade card and choose a fade duration. Crossfade requires at least two tracks with readable durations.
