# Changelog

## 2.1.5
- Four-item bottom navigation and gesture routing.
- Transparent Android status/navigation bars with status icon mode bridge.
- Selective Music and Download subfolder scanner.
- Full-screen player overlay and glass-vinyl intro.
- Dual-deck crossfade check loop and exponential fade-in.
- Kotlin Android activity and MediaStore plugin.

# Changelog

## 2.1.0
- **Bottom navigation:** the top tabs are gone. A glass oval bar holds Home | Your tracks | Search (raised centre button) | Playlists | Settings. Swipe left/right on a page to change tab.
- **Your tracks** tab (All | Favorites | Recently played pills) with Library order, track count and a green highlight on the playing row. Lists load 20 rows at a time.
- **Search** tab with a big auto-focused search box and results below (debounced 150 ms).
- **Settings** page: Custom crossfade (peach, default 10 s), Playback tools (speed, sleep timer Off/5/10/15/30/60), Equalizer (green sliders, Custom preset), plus Appearance / stats / backup. Values are saved.
- **Full-screen player, Apple Music style:** album art edge-to-edge with a dark gradient, floating glass title pill (heart that turns red + add to playlist), thin progress bar, three thin-border circle controls (small Shuffle/Repeat beside them), lyrics/queue/tools sheet that peeks from the bottom. Swipe up to open it, down to close it; swipe left/right for next/previous; swipe down to close the player. With no lyrics the peek shows "Next up".
- **Library, Spotify style:** Your Library with Playlists / Albums / Downloaded pills, sort row, grid or list, 2x2 collage covers for playlists with 4+ songs, blue "Local Files" folder. Playlist page with big title, + Add music, green Shuffle and Play, Edit / Sort / Name & details / More, per-song menu, and an Add-music sheet (search, From device, Liked Songs, checkboxes, Done). Playlists are saved to localStorage.
- **Performance:** blur only on the bottom bar, sheets and mini player; `content-visibility` rows; lazy, async images; 200x200 WebP thumbnails for lists (full art is kept for the player); requestAnimationFrame progress; double-tap guard when switching tabs.
- **Android:** edge-to-edge with transparent bars, status-bar icons follow the theme, safe-area insets and keyboard height sent to the web UI, display mode closest to 90 Hz, hardware-layer WebView, `hardwareAccelerated` set in the manifest.
- Dark theme is now the default (your saved choice is respected).
- Fixed: the "Last scan" line (v2.0) was added to the Settings sheet instead of the Add-music sheet.

## 2.0.0
- New logo: transparent spinning vinyl with a glass "m0x" + red glass "playlitz" wordmark (adapts to light and dark)
- Song-name cleaner: strips `SpotiDown.App -`, extensions, underscores and "(Official Video)"-style junk; splits "Artist - Title"
- Reads real Title / Artist / Album from MP3 (ID3) tags, offline, no extra library; existing tracks are fixed once on first launch
- "Local file" replaced by "Unknown artist"; the player shows a big title with a small artist line
- Album art: blurred glow behind the cover, dark placeholder instead of a white box
- Scan sheet shows when and what was last scanned
- Fixed: `package.json` was empty, which broke `npm install` in the Android workflows

## 1.9.0
- Home screen, floating glass nav, daily mix
- Music-folder scanning with saved folders and rescan; Android folder-path scan
- Docs site, F-Droid/Fastlane metadata, AGENTS.md

## 1.8.0
- Liquid Glass 2.0 UI, skins, art-driven accent, blur control
- Full-screen Now Playing with synced lyrics (LRC / LRCLIB), queue reorder
- A-B loop, Vinyl pitch, FFT visualizer
- Stats and Vault backup/restore
- GitHub: Pages, release APK, issue templates, Dependabot

## 1.6.2
- New vinyl app icon
\n## v2.1.6 — Immersive Full Player\n\n- Reworked Full Player into a true edge-to-edge artwork-led screen.\n- Added glass metadata pill, favorite/add controls, full-width seek bar, five playback controls, and a slide-up queue drawer.\n- Removed the square cover layout from Full Player; artwork now fills the player background with a contrast gradient.\n- Hid the Home mini-player and app navigation while Full Player is open.\n- Added cache-busted `v216.css` and `v216.js` assets.\n