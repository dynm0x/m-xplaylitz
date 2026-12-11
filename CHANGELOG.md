## 2.4.1 — Freeze hotfix
- Fixed a self-triggering navigation MutationObserver: the Playlists label is now updated only when its text actually differs, preventing an endless DOM mutation loop that could freeze the entire interface.
- Kept the existing v2.4.0 layout and Local Files changes; no playback/scanning engine rewrite.
- Verified JavaScript syntax across the packaged scripts and checked that every script referenced by both web entry points exists.

## 2.3.9
- Restored the visible local Search input beneath All/Songs/Artists/Albums/Folders filters.
- Search filters remain local-library-only and use the selected metadata scope.
- Applied the previously missing editorial font styles to playlist titles.
- Added persistent custom cover photo controls to playlist detail artwork.
- Refined playlist detail artwork, controls, and track-row spacing.

## 2.3.8
- Most Played charts now appear only on Home; removed the Most Played smart playlist from Library.
- Removed the Home search shortcut and Library search shortcut; Search tab now owns local search with Songs, Artists, Albums and Folders scopes.
- Added varied editorial typography to playlist titles while keeping track metadata readable.

## 2.3.7
- Playlist cards now use a stable per-playlist editorial typography style and 2×2 artwork collage when no custom cover is selected.
- Most Played is scoped to Home only; Search and Library no longer show the listening charts.
- Added dedicated Home / Search / Library / Settings bottom navigation for mobile.
- Preserved custom playlist cover photo support and existing playback history.

# Changelog

## 2.3.5
Cover art: tracks that showed a blank picture now show their embedded cover. (2.3.4 was not released; this follows the 2.3.3 build.)
- **New cover reader (`coverart.js`)** for MP3 and WAV (ID3v2.2, 2.3 and 2.4), M4A / MP4 / M4B, FLAC (also with an ID3 prefix) and Ogg Vorbis / Opus. On a test set of 18 files the old reader found 7 pictures correctly; the new one found all 18.
  - Fixed ID3 cases the old reader missed: tag-wide and per-frame unsynchronisation, v2.4 data-length-indicator frames, v2.4 tags with plain (non synch-safe) frame sizes, and files with several pictures (the front cover is preferred over the back cover or an icon).
  - Only the tag is read, never the first 24 MB of the file.
- **Every format, not just `.mp3`:** the picture is read when a file is imported, when a song starts playing, and in a one-time pass at start-up for songs that had none (each song is checked once and remembered).
- **Android:** if the app cannot read a file's picture, Android is asked for it (800 px when the song plays); small covers for the whole library still load in the background (2.3.3).
- **Now Playing and the lock screen** use the small saved cover while the large one is still loading, instead of an empty frame.
- Covers are cached as 200 px thumbnails and as the full picture; replaced pictures release their memory.

## 2.3.3
Built on the "fixed folder playback" zip (single-transaction library update, SAF addresses passed to Capacitor unchanged).
- **Album art before play:** covers are now read from the music files in the background (Android: `loadThumbnail`, then the picture inside the file), visible songs first, and saved. Lists, albums, artists, folders, Home and the mini player show the picture immediately instead of a blank until the song plays. Covers are saved, so this happens once.
- **Folder scan:** songs Android has already indexed get their title, artist, album and length from Android's index (fast, no per-file opening); a "Reading your folder…" / "Scanning your music…" message stays on screen until the scan finishes.
- **Scroll:** fixed a jump of the whole list (the placeholder size for off-screen rows was 20 px too tall, so the page height changed while scrolling); the page-wide touch listener no longer blocks scrolling; rows no longer each get their own GPU layer.
- **Taps:** no tap delay or highlight flash, a small press effect, and the mini player and playing row react instantly while the audio loads.
- **Full-screen player:** one blur layer instead of three, passive touch handling, GPU hints only while it animates.
- Cover pictures fade in instead of popping in.

## 2.3.2
- **Library** now has Playlists | Artists | Albums | Folders | Songs. Smart playlists (Favorites, Most Played, Recently Played) sit at the top of Playlists. Any artist, album, folder or smart list can be saved as a playlist.
- **Sleep timer:** new "End of current song" (no crossfade into the next song, playback pauses at the end) and "Custom…" minutes (1 to 600).
- **Themes:** 15 skins (10 new: Ocean, Forest, Mint, Gold, Crimson, Violet, Sakura, Ice, Lime, Mono) on top of light and dark.
- **Playback restore:** the last song, position and queue come back after a restart, paused; tap play to continue.
- **Other music apps:** Settings → Open Spotify / Apple Music / YouTube Music. Installed: it launches. Not installed: Play Store, then the web page. The build adds the `<queries>` entry Android 11+ needs to see those apps.

## 2.3.1
- **Playlists from .m3u / .m3u8** (for example exported from Apple Music with AM2A): playlists are rebuilt inside the app from the songs you already have, and re-importing updates a playlist instead of duplicating it. See `docs/apple-music.md`.
  - Android: **Pick a folder** reads the `.m3u` files in that folder; **Scan All Music** also looks for playlists Android has indexed.
  - Anywhere: **Library → ⇪** and **Settings → Import playlists (.m3u)**; `.m3u` files chosen in the normal file / folder picker are imported too.
  - Song matching copes with macOS accents, `%20`, Windows `\` and phone paths, duplicate file names and `#EXTINF` titles.
- `.m3u` files are no longer mistaken for songs when picked with audio files.

## 2.3.0
Architecture: one application state (`M0X.state`) and one navigation controller (`M0X.nav`); see `docs/ARCHITECTURE.md`.
- **Scrolling / Library:** the song list loads 20 rows at a time and appends new rows instead of rebuilding the list; rows use CSS containment instead of a GPU layer each; the id-to-index lookup is built once per render, not once per row.
- **Search:** cached lower-case search keys; typing renders on the next frame instead of waiting 150 ms; extra `render()` calls in the same frame are merged.
- **Android Back / Navigation:** one `back()` path for system Back, left-edge swipe and the browser back. No timing guard (the old 200 ms lock could swallow a tap).
- **Keyboard:** Enter, scrolling, tapping a result, leaving Search and the first Back press all hide it; focus returns to the search box after a sheet or the player closes.
- **Artwork:** 200 px thumbnails are made when the phone is idle; old thumbnail and cover addresses are released.
- **Memory:** the infinite-scroll observer no longer collects old targets; the progress loop only runs while music plays or the player is open; removed songs release their image addresses.
- **Audio:** playback continues through every tab, sheet and the player (tested); the audio context is woken when the app returns to the front.
- **Offline:** DM Sans is bundled (`fonts/`); no request leaves the app for fonts.
- **Cache fix:** `index.html` still had `?v=2.1.6` on every script, so browsers could keep serving old JavaScript. All files now use `?v=2.3.0`.
- Bottom bar label "Playlists" is now "Library".

## 2.2.2
- **New icon:** a low-key black-glass vinyl with a white rim and a red label (alternatives in `icons/ideas/`).
- **Black glass look** (iOS 26 style) for dark mode: near-black background, glass cards and bottom bar, soft red/white glow.
- **Icon in the APK:** the build installs the icon under its own name (`m0x_launcher`), points the manifest at it, builds every size from `icons/` and stops with an error if anything is missing.
- **Use this folder / scan:** songs Android already knows play through their normal address; the rest through the folder address, which is now encoded correctly (it contained `%2F`, which Capacitor decoded wrongly).
- **Back / swipe-back:** a left-edge swipe goes back in the app (detail → library, tab → Home); the browser back trap re-arms on every tap.
- **Edit song info:** title, artist, album and cover, from the ☰ menu, the player "..." menu and playlist songs. Edits survive a re-scan.
- **Save as playlist:** in Local Files, turn the current folder filter into a playlist.
- **Import songs** button in Settings (Files app, Drive and other clouds).
- Store description updated.

## 2.2.1
- **App icon:** the Android build now installs the m0xplaylitz icon through `scripts/install-icons.sh`. It removes Capacitor's default blue "X" icon, copies the committed icons, rebuilds them from `icons/icon-1024.png` if they are missing, and stops the build with a clear error if anything is wrong.

## 2.2.0
- **APK build always uses the newest web files:** the Android workflow now syncs the root files into `www/` itself and also runs when `index.html`, `*.js`, `*.css` or `scripts/` change (before, uploading only the root files left the APK on the old version).
- **Swipe-back in the Android app:** the left edge is reserved for the player while it is open, the drag zone is 64 px wide, and the system Back gesture slides the player away instead of cutting it.
- Settings shows a build line (version, Android app or Browser, bridge and scanner status).

## 2.1.9
- **"Use this folder" now works and scans:** the chosen folder (and its sub-folders) is read directly through Android's folder access, so songs show up even if Android hasn't indexed them yet. Title, artist, album and length come from the files. Any folder is accepted (Music, moxplaylitz-music, SD card), not only Music/Download.

## 2.1.8
- **Swipe-back player:** swipe from the left edge of the full-screen player and the whole screen follows your finger; past 35% of the width it closes, otherwise it springs back. The seek bar is excluded from the system back gesture on Android.
- The last "Your tracks" labels are gone (the list is simply "Library" on Home).

## 2.1.7
- Bottom bar is now Home | Search | Playlists | Settings. The "Your tracks" tab and the raised white Search circle are gone; Search is a normal tab.
- Your tracks (All / Favorites / Recently played, Library order, count) now sits at the bottom of Home.
- Back / edge-swipe in the browser no longer leaves the page: it closes sheets and the player, goes Home, then "Press back again to exit".

## 2.1.6
- **Folder picker fix:** every "pick a folder" button in the Android app now opens the native picker inside Music, where **Use this folder** is enabled, instead of the old root-level picker that showed "Can't use this folder". Music and moxplaylitz-music are created if missing.

## 2.1.5
- **Selective music folders:** Settings → "Music Folder — Selective" (Current Folder, Find Local Folder, radio list with name / path / count / ✓). Choosing a folder saves it and opens Local Files filtered to it.
- **Local Files filter tabs** ("Name • Count", All first) sit in the Shuffle + Play row; the active tab scrolls to the centre; each song shows 📁 folder under the artist.
- **Folder picker fix:** the Android picker now opens inside Music, remembers the folder (`takePersistableUriPermission`) and explains "Music › Create New Folder › moxplaylitz-music › Use This Folder" when the storage root is chosen. "Scan All Music" uses MediaStore (no picker, `READ_MEDIA_AUDIO` only).
- **Your tracks:** `+` opens Add to playlist directly and `☰` opens the song menu. There is no "already in playlist" popup.
- **Swipe navigation:** Home → Your tracks → Search → Playlists → Settings, clamped, with a light haptic. Android Back is handled by the app (closes sheets/player, then goes Home, then "press back again" and minimises); system gesture exclusion on the swipe areas; predictive back off.
- **Full player:** only a swipe down of 150 px or more closes it; swiping left/right does nothing there.
- **Crossfade:** equal-power curves (no volume dip), 500 ms watchdog, console logs, AudioContext unlock on first touch. Tested at 10 s, 5 s and 1 s.
- **Edge-to-edge:** transparent bars, cutout `shortEdges`, flat app colours `#F2F4F7` / `#1A1A1A` (also the theme-color and window colour), 72 px bottom bar `rgba(40,40,40,.78)`, 1080x2436 portrait splash, status-bar icons follow the theme.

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

## 2.4.0 — 2026-12-11
- Corrected fixed mini-player and bottom navigation placement with Android safe-area insets.
- Renamed the bottom navigation destination from Library to Playlists.
- Refreshed Local Files detail into a compact Spotify-inspired list with duration, cached artwork, artist/album labels, and green shuffle/play controls.
- Removed legacy Local Files filter and Save as playlist controls from the detail view.
- Set playlist hero cover height to 340px with top and bottom gradients.
