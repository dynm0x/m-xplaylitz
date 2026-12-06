# Agent notes
- Web app: `index.html`, `app.js` (core), `v18.js`/`v19.js`/`v20.js`/`v21.js` (feature layers), `styles.css`, `v18.css`, `v19.css`.
- `www/` is a copy for Capacitor. Run `bash scripts/sync-www.sh` after changes.
- Android scanner: `android-plugin/MusicScannerPlugin.java` (accepts `{all}` or `{folder}`).
- Releases: tag `vX.Y.Z`; docs built by the Pages workflow from `docs/` + `mkdocs.yml`.
- Song names: `v20.js` (cleaner + ID3). Logo/glow styles: `v20.css`.
- v2.1 UI (bottom bar, library, player layout) lives in `v21.js` / `v21.css`. `MainActivity.java` handles edge-to-edge, refresh rate and insets.
- v2.1.5: folder features, Back handling and the crossfade watchdog are in `v215.js`.
- v2.3.0: `core.js` (state, helpers) loads before `v21.js`; `v230.js` loads last. See `docs/ARCHITECTURE.md`. Bump the `?v=` in `index.html` on every release.
