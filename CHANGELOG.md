# Changelog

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
