# m0xplaylitz — Liquid Glass v1.4

A local-first music player with a bright pearl Liquid Glass interface.

## Publish with GitHub Pages
1. Upload the contents of this folder to the root of your GitHub repository.
2. In **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/(root)`.
3. Open the GitHub Pages URL in Chrome.

## v1.4 updates
- Album artwork is displayed at 80% opacity (a 20% fade), with a subtle hover reveal.
- Playlist tools: create, add tracks, open, play all, rename, remove tracks, and delete playlists.
- Android/Chrome lock-screen and notification media controls through the Media Session API: track title/artist/artwork, play/pause, previous/next, and seek actions where supported. Android/Chrome controls are rendered by the operating system; a web page cannot force the native notification itself to use a Liquid Glass visual style. The app interface and web player remain Liquid Glass.
- Folder import is restricted to a selected folder named `Music`; choose **Choose Music folder** and select the device's `Music` folder. Individual file import remains available through **Add music**.
- Light pearl theme colors are used for the installed web app.

## Use
- Tap **Add music** to select individual audio files.
- Tap **Choose Music folder** to import from the device folder named `Music` only.
- Files and playlists are stored in this browser's IndexedDB/local storage on this device.
- Crossfade remains available with a 1–12 second fade duration.

## Platform notes
- Folder selection is limited by browser-provided directory picker support. The app can validate the selected directory name, but cannot silently browse the phone's storage.
- Lock-screen controls depend on Android Chrome support and playback being started from the page. Android controls may use the system's own notification appearance rather than the app's CSS.
- This is a PWA-ready web app source project, not a signed Android APK.
