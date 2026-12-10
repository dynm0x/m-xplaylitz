# m0xplaylitz architecture (v2.3.0)

```
                 m0xplaylitz Core
     one navigation controller and one application state
        (core.js: M0X.state, M0X.nav in v21.js)
                         │
 ┌───────────────┬───────┴────────┬──────────────┐
 │ Audio Engine  │ Library Engine │ Search Engine│
 │ playback and  │ songs, folders,│ fast         │
 │ crossfade     │ playlists      │ filtering    │
 ├───────────────┼────────────────┼──────────────┤
 │ UI Engine     │ Navigation     │ Storage      │
 │ rendering and │ back and       │ IndexedDB and│
 │ artwork       │ screen state   │ settings     │
 └───────────────┴───────┬────────┴──────────────┘
                         │
              Liquid Glass Interface
     Home · Search · Library · Player · Settings
```

| Part | Where it lives |
|---|---|
| Core (state, helpers) | `core.js` → `M0X.state`, `M0X.store`, `M0X.search`, `M0X.audio`, `M0X.ui` |
| Audio Engine | `app.js` (two decks, gain nodes, equal-power crossfade), `v215.js` (crossfade watchdog) |
| Library Engine | `app.js` (tracks, scan), `v21.js` (Library page, playlists), `v215.js` (folders, tag editor) |
| Search Engine | `app.js` (`searchKey` cached keys), search tab in `v21.js` |
| Cover art | `coverart.js` (`extractCover`: ID3v2, MP4 `covr`, FLAC, Ogg/Opus, WAV), `v233.js` (Android thumbnails) |
| UI Engine | `app.js` (`trackRow`, `bindRows`, `appendMoreRows`), `v21.js` (bars, sheets, player), `v230.js` (render batching) |
| Navigation | `v21.js` → `M0X.nav` (`go`, `back`); system Back, left-edge swipe and the browser back all end in `handleAppBack()` |
| Storage | `app.js` (IndexedDB: `dbPut`, `dbDelete`), `M0X.store` (localStorage) |
| Android shell | `android-plugin/` (MainActivity, MusicScannerPlugin) |

Rules
- Screens read `M0X.state`; only `go()`, `M0X.nav.open()` and `M0X.nav.back()` change it.
- Navigation code never touches audio. Playback keeps going through every tab, sheet and the player.
- Rows are built by `trackRow()` and bound by `bindRows()`; extra behaviour is added with `rowHooks.push(fn)`, so appended rows get it too.
- Object URLs for artwork are released with `releaseArt(track)` when a song is removed or its cover changes.
