# Agent notes
- Web app: `index.html`, `app.js` (core), `v18.js`/`v19.js`/`v20.js` (feature layers), `styles.css`, `v18.css`, `v19.css`.
- `www/` is a copy for Capacitor. Run `bash scripts/sync-www.sh` after changes.
- Android scanner: `android-plugin/MusicScannerPlugin.java` (accepts `{all}` or `{folder}`).
- Releases: tag `vX.Y.Z`; docs built by the Pages workflow from `docs/` + `mkdocs.yml`.
- Song names: `v20.js` (cleaner + ID3). Logo/glow styles: `v20.css`.
