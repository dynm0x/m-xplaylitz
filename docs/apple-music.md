# Apple Music playlists on Android (AM2A + m0xplaylitz)

1. On the Mac, use **AM2A** (Apple Music to Android): `index.js export` copies the songs and writes one `.m3u` file per playlist into a folder (for example `AM2A/`).
2. Copy that whole folder (songs and `.m3u` files together) into the phone's **Music** folder, for example with OpenMTP.
3. In m0xplaylitz (Android app), open **Settings → Music Folder — Selective → Scan All Music**. The songs are added and each `.m3u` becomes a playlist in **Library**.
   - Or use **Pick a folder…**, choose `Music › AM2A` and tap **Use this folder**. The folder's songs and playlists are imported together.
   - Or open **Library → ⇪** (or **Settings → Import playlists**) and choose one or more `.m3u` / `.m3u8` files. The songs must already be in the library.
4. Changed a playlist on the Mac? Export again, copy the folder over, and import again. A playlist with the same name is **updated**, not duplicated.

How songs are matched: by their folder and file name relative to the `.m3u` file, then by file name alone (best folder match if several), then by the `#EXTINF` "Artist - Title" line. Accented names from macOS (NFD) are matched correctly; `%20`, Windows `\` paths and `/storage/emulated/0/...` paths are understood. Songs that cannot be found are counted in the message ("N not found").
