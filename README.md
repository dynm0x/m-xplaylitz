# m0xplaylitz Android v2.0.0

Standalone v2.0 source package based on the v2.0 requirements supplied in ChatGPT.

## Included
- Liquid-glass dark UI with vinyl wordmark
- Home / Library, Favorites, Recently played, Playlists and Folders tabs
- Folder picker (Android WebView/browser support varies; see note below)
- Audio filtering for MP3, M4A, WAV, FLAC, OGG and AAC
- Filename cleanup and Artist - Title parsing
- Full player, mini player, seek/progress, shuffle and repeat
- Custom crossfade using Web Audio gain ramps
- Local persistence for favorites, playlists, settings and recent-play metadata
- GitHub Actions workflow to build an Android debug APK with Capacitor

## Important source/baseline note
This is a standalone v2.0 source package built from the requirements and code supplied in the conversation. It is **not a verified patch/merge of your private or current v1.9 working tree**, because that complete source tree was not available in this chat. Review/merge any v1.9-only native features before replacing your existing repository.

## Build
1. Upload the contents of this ZIP to a new branch or repository.
2. Run the **Build m0xplaylitz Android v2.0** GitHub Actions workflow.
3. Download the `m0xplaylitz-android-v2.0-debug` artifact.

## Folder scanning limitation
The web folder picker uses `webkitdirectory`. Android WebView support is inconsistent and browsers may require folder selection again after app restart. This package includes a browser-based scanner; a fully persistent Android Storage Access Framework scanner requires native Android integration and device testing before it can be called production-ready.

## Supported local audio
`.mp3 .m4a .wav .flac .ogg .aac`
