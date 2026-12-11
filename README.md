# m0xplaylitz v2.3.9

Premium dark Liquid Glass offline music player. v2.3.9 restores a visible Search input beneath the local filters and applies working editorial playlist typography plus persistent custom playlist cover photos. v2.3.9 keeps Most Played charts exclusively on Home, moves local search and filters to Search, removes the Library search shortcut, and adds varied editorial typography to playlist titles. Listening statistics continue accumulating locally.

<p align="center"><img src="icons/icon-512.png" alt="m0xplaylitz icon" width="168"></p>

<h1 align="center">m0xplaylitz — Liquid Glass v2.1</h1>

Offline-first Liquid Glass music player: local library, playlists, custom crossfade, sleep timer and playback speed. Web app + Android APK.

> Your music. Your device. Pure Liquid Glass.

m0xplaylitz plays the music you already own, wrapped in a translucent pearl interface that looks right on phone and desktop. No streaming account, no ads, no internet required.

## What's new in v2.3.9
- Restored the visible Search field directly beneath the All / Songs / Artists / Albums / Folders filters.
- Search now filters the local library by the selected metadata scope; it does not launch web search.
- Playlist detail titles now use five distinct editorial font treatments, selected consistently per playlist.
- Added a persistent Change cover control to playlist detail artwork, stored in IndexedDB.
- Refined the playlist hero artwork, action chips and track rows; Most Played remains Home-only.

## What's new in v2.3.7
- Album covers now load for MP3, M4A, FLAC, Ogg/Opus and WAV files (the old reader only handled some MP3 tags).

## What's new in v2.3.3
- Album covers show before a song is played; folder scan reads tags from Android's index; smoother scrolling, taps and full-screen player.

## What's new in v2.3.2
- Library: Playlists, Artists, Albums, Folders and Songs, with Favorites and Recently Played smart lists. Most Played is Home-only.
- Sleep timer: end of current song and custom minutes. 15 skins. Playback restore after restart.
- Open Spotify / Apple Music / YouTube Music from Settings.
- Not part of this app on purpose: ads, in-app purchases, Firebase and push notifications (no account, no ads, no tracking).

## What's new in v2.3.1
- Import `.m3u` playlists (Apple Music via AM2A, and other apps). Guide: `docs/apple-music.md`.

## What's new in v2.3.0
- Faster, steadier scrolling and search, offline fonts, one back path, keyboard handling, lower memory use.
- Architecture notes in `docs/ARCHITECTURE.md`.

## What's new in v2.2.2
- New black-glass vinyl icon and black glass look.
- Folder picker / scan fixes, back and swipe-back fixes, icon fix in the APK build.
- Edit song info (title, artist, album, cover) and Save a folder as a playlist.

## What's new in v2.1.5
- **Selective folders** in Settings and **folder filter tabs** in Local Files.
- **Folder picker fix** (starts in Music, remembers the folder) plus **Scan All Music** with no picker.
- **Swipe tabs** and **Back** handling that never drops you to the phone home screen.
- **Crossfade** with equal-power curves and debug logs.
- Transparent system bars, 1080x2436 splash.

## What's new in v2.1
- **Bottom bar navigation:** Home | Your tracks | **Search** (raised centre) | Playlists | Settings. Swipe a page left/right to change tab. The old top tabs and the Now Playing page are gone; tap the mini player for the full-screen player.
- **Apple Music-style player:** full-bleed album art, floating glass title pill with a red heart, thin progress bar, circle controls, and a lyrics / queue / tools sheet that peeks from the bottom (swipe up / down).
- **Spotify-style library:** collage covers, Local Files folder, playlist page with **+ Add music**, shuffle, play, edit, sort and an add-songs sheet.
- **Settings page:** crossfade, playback tools and equalizer, plus appearance and backup.
- **Smoother:** lighter rendering, 20-at-a-time lists, small WebP thumbnails, and on Android edge-to-edge with a ~90 Hz display mode.

## What's new in v2.0
- **New logo:** a transparent, slowly spinning vinyl with a red label, and a glass wordmark (white/dark `m0x` + red `playlitz`).
- **Clean song names:** `SpotiDown.App - Artist - Title.mp3` becomes *Title* by *Artist*. Real tags are read from MP3 files; otherwise the filename is split on ` - `. Add your own overrides in the `FIXES` list at the top of `v20.js`.
- **Player text:** big title, small artist, never "Local file" (shows "Unknown artist" if nothing is known).
- **Album art:** soft blurred glow behind the cover and a dark placeholder when there is no art.
- **Scan sheet:** shows the last scan (songs, folder, time).
- **Fix:** `package.json` was empty in v1.9; it now declares Capacitor so the Android workflows build.

## What's new in v1.9
- **Home screen** like the reference design: pill filter tabs, quick-pick tiles, a daily mix recommendation and a "Picked for you" row.
- **Floating glass navigation** (Home, Playlists, Add, Search) above the mini-player on phones.
- **Music-folder scanning:** ＋ → *Scan a music folder* finds every song in sub-folders, remembers the folder and rescans in one tap (Chrome/Edge/Android Chrome). Android app: scan a folder by path, e.g. `Music/Rock`.
- Repo now has `docs/` (MkDocs, published with Pages), F-Droid and Fastlane metadata, and `AGENTS.md`.

## What's new in v1.8
- **Liquid Glass 2.0:** frosted, specular glass panels, a blurred album-art backdrop and an accent colour pulled from the cover. Pick a skin (Pearl, Aurora, Rose, Graphite, Sunset) and set the blur strength in **⚙ Settings**.
- **Full Now Playing screen:** tap the mini-player for a full-screen view with large art, glass transport controls, seek bar with remaining time, and Lyrics / Queue / Tools tabs.
- **Synced lyrics:** import an `.lrc` file per track (or optionally fetch from LRCLIB when online). Lines highlight in time and tap-to-seek.
- **Queue management:** reorder or remove upcoming tracks from the player.
- **A-B loop, Vinyl pitch mode and a beat-reactive FFT visualizer** in the Tools tab.
- **Stats:** play counts and listening time; **Vault** backup / restore of playlists, favorites, history and settings to a JSON file.
- **GitHub:** Pages deploy, tagged-release APK workflow, issue templates and Dependabot.

## What's new in v1.6.2
- **New app icon:** the red circle is now a red vinyl disc with grooves, a cream label and a spindle hole, with a new bold font for the m0x wordmark. Included as an SVG, PNGs, a maskable PWA icon, favicons and Android launcher icons (adaptive, round and legacy). The Android build installs them automatically.

## What's new in v1.6.1
- **Finds your music automatically (Android app):** tap **Find my music** and the app asks for permission once, then locates the Music folder on your phone and adds every song. It checks again on each launch, so new songs appear and deleted ones disappear. If the Music folder is empty it offers to search all audio on the device.
- **Any folder works on the web version:** "Choose music folder" no longer requires the folder to be named Music.
- Songs found this way are played straight from your phone's storage, so they aren't copied into the app. Album art for them loads the first time a song is played.

## What's new in v1.6
- **Equalizer:** bass, mid and treble sliders (±10 dB) with Flat, Bass boost, Vocal and Treble boost presets. Settings are remembered.
- **Favorites:** tap the heart beside any track (or on the Now Playing card) and find them in the new Favorites tab.
- **Sorting:** Library order, Newest first, Title A–Z, Artist A–Z or Longest first. Sorting changes the list display only; Next/Previous still follow library order.
- **Remove from library:** the ✕ button removes a track from the app (the original file on your device is untouched) and cleans it out of playlists, favorites and the queue.
- **Remembered state:** Recently played is now saved between sessions and ordered by most recent; the light/dark choice is saved too.
- **Keyboard shortcuts:** Space play/pause, ←/→ seek 5 s, N next, P previous, F favorite.

## Features
- **Offline-first:** tracks and playlists stay on your device.
- **Liquid Glass UI:** pearl, translucent design with light and dark modes.
- **Library tools:** search, sorting, favorites, playlists, queue, recently played and album artwork (with custom cover art).
- **Custom crossfade:** adjustable 1–12 second transitions via Web Audio.
- **Equalizer and playback speed:** 3-band EQ with presets, and 0.75×–2× speed, both remembered between sessions.
- **Sleep timer:** 15, 30, 45, 60 or 90 minutes.
- **Lock-screen controls:** Android/Chrome media-session metadata and actions.
- **Flexible import:** automatic Music-folder search in the Android app, or pick a folder / individual files in the browser (MP3, M4A/AAC, WAV, OGG/Opus, FLAC).

## Run it
Open `index.html` in a modern browser, or serve the folder:

```bash
npx serve .
```

## Publish on GitHub Pages
Settings → Pages → Source: **GitHub Actions**. The *Deploy GitHub Pages* workflow publishes on every push to `main`.

## Build the Android APK on GitHub
The `www/` folder is the Android web bundle. After editing root files run `./scripts/sync-www.sh` (CI also does this on release).
1. Push everything to the `main` branch.
2. Open **Actions → Build m0xplaylitz Android APK → Run workflow**.
3. Download the `m0xplaylitz-v2.1.6-android-debug` artifact and unzip it to get `app-debug.apk`.

The workflow generates the Android wrapper with Capacitor during CI, installs the app icon from `android-plugin/res/` and adds the music scanner from `android-plugin/` (plus the audio permission). The output is a **debug APK**, not a signed Play Store release.

## Notes
- In a browser, imported audio is stored in the browser's storage, and a web page can't scan storage without a file or folder picker. In the Android APK, the native `android-plugin/` scanner reads your music through Android's media library (permission: *Music and audio*).
- Format support depends on the device's WebView/browser; codec playback varies.
- Lock-screen appearance is controlled by Android, not the app's CSS.

## Tech
Vanilla JS, Web Audio API (crossfade + EQ), IndexedDB, Capacitor 6.

## License
MIT

## Releasing
```bash
git tag v2.1.6 && git push --tags   # builds the APK and attaches it to a GitHub Release
```

## Not included
Streaming and DRM features (Apple Music, ALAC/Dolby Atmos streaming, YouTube Music sign-in, Google Cast, Android Auto) need native code or paid services and are not part of this offline web/Capacitor build.
