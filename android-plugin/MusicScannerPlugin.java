package com.dynm0x.m0xplaylitz;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import java.util.HashMap;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import android.content.Intent;
import android.media.MediaMetadataRetriever;
import java.util.ArrayDeque;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import java.util.LinkedHashMap;
import java.util.Map;
import android.content.ContentUris;
import android.database.Cursor;
import android.net.Uri;
import android.util.Base64;
import android.os.Build;
import android.provider.MediaStore;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Finds songs through Android's MediaStore, so the app can locate the Music
 * folder by itself instead of asking the user to add files one by one.
 */
@CapacitorPlugin(
    name = "MusicScanner",
    permissions = {
        @Permission(alias = "audio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
    }
)
public class MusicScannerPlugin extends Plugin {

    private String permissionAlias() {
        return Build.VERSION.SDK_INT >= 33 ? "audio" : "storage";
    }

    @PluginMethod
    public void scan(PluginCall call) {
        if (getPermissionState(permissionAlias()) != PermissionState.GRANTED) {
            requestPermissionForAlias(permissionAlias(), call, "permissionCallback");
            return;
        }
        doScan(call);
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        if (getPermissionState(permissionAlias()) == PermissionState.GRANTED) {
            doScan(call);
        } else {
            call.reject("Permission to read music was denied.");
        }
    }

    private void doScan(PluginCall call) {
        boolean all = Boolean.TRUE.equals(call.getBoolean("all", false));
        String folder = call.getString("folder", "");
        Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String[] projection = {
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.SIZE,
            MediaStore.Audio.Media.DATE_ADDED,
            MediaStore.Audio.Media.MIME_TYPE,
            MediaStore.Audio.Media.ALBUM_ID,
            Build.VERSION.SDK_INT >= 29 ? MediaStore.Audio.Media.RELATIVE_PATH : MediaStore.Audio.Media.DATA
        };

        String selection;
        String[] args = null;
        if (all) {
            selection = MediaStore.Audio.Media.IS_MUSIC + " != 0";
        } else if (folder != null && !folder.isEmpty() && Build.VERSION.SDK_INT >= 29) {
            selection = MediaStore.Audio.Media.RELATIVE_PATH + " LIKE ?";
            args = new String[] { folder + "/%" };
        } else if (folder != null && !folder.isEmpty()) {
            selection = MediaStore.Audio.Media.DATA + " LIKE ?";
            args = new String[] { "%/" + folder + "/%" };
        } else if (Build.VERSION.SDK_INT >= 29) {
            selection = MediaStore.Audio.Media.RELATIVE_PATH + " LIKE ?";
            args = new String[] { "Music/%" };
        } else {
            selection = MediaStore.Audio.Media.DATA + " LIKE ?";
            args = new String[] { "%/Music/%" };
        }

        JSArray tracks = new JSArray();
        Map<Long, String> albumArtCache = new HashMap<>();
        try (Cursor cursor = getContext().getContentResolver().query(
            collection, projection, selection, args,
            MediaStore.Audio.Media.TITLE + " COLLATE NOCASE ASC")) {
            if (cursor != null) {
                while (cursor.moveToNext()) {
                    long id = cursor.getLong(0);
                    String artist = cursor.getString(3);
                    if (artist == null || "<unknown>".equals(artist)) artist = "";
                    JSObject item = new JSObject();
                    item.put("id", id);
                    item.put("uri", ContentUris.withAppendedId(collection, id).toString());
                    item.put("name", cursor.getString(1));
                    item.put("title", cursor.getString(2));
                    item.put("artist", artist);
                    item.put("album", cursor.getString(4));
                    item.put("duration", cursor.getLong(5) / 1000.0);
                    item.put("size", cursor.getLong(6));
                    item.put("added", cursor.getLong(7));
                    item.put("mime", cursor.getString(8));
                    item.put("folder", folderOf(cursor.getString(10)));
                    long albumId = cursor.getLong(9);
                    String artwork = albumArtCache.get(albumId);
                    if (artwork == null && !albumArtCache.containsKey(albumId)) {
                        artwork = readAlbumArtwork(albumId);
                        albumArtCache.put(albumId, artwork == null ? "" : artwork);
                    }
                    if (artwork != null && !artwork.isEmpty()) item.put("artwork", artwork);
                    tracks.put(item);
                }
            }
        } catch (Exception e) {
            call.reject("Could not read your music: " + e.getMessage());
            return;
        }

        JSObject result = new JSObject();
        result.put("tracks", tracks);
        call.resolve(result);
    }

    /** Read Android MediaStore's shared album cover and return a WebView-safe data URL. */
    private String readAlbumArtwork(long albumId) {
        if (albumId <= 0) return null;
        try {
            Uri artUri = Uri.parse("content://media/external/audio/albumart/" + albumId);
            try (InputStream in = getContext().getContentResolver().openInputStream(artUri);
                 ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                if (in == null) return null;
                byte[] buffer = new byte[8192];
                int count;
                while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
                byte[] image = out.toByteArray();
                if (image.length < 100) return null;
                String mime = image.length > 3 && image[0] == (byte)0x89 ? "image/png" : "image/jpeg";
                return "data:" + mime + ";base64," + Base64.encodeToString(image, Base64.NO_WRAP);
            }
        } catch (Exception ignored) { return null; }
    }

    /** "Music/Slp/" (API 29+) or "/storage/emulated/0/Music/Slp/song.mp3" (older) -> "Music/Slp". */
    private String folderOf(String raw) {
        if (raw == null) return "";
        String p = raw;
        if (Build.VERSION.SDK_INT < 29) {
            int cut = p.lastIndexOf('/');
            p = cut > 0 ? p.substring(0, cut) : "";
            String[] roots = { "/storage/emulated/0/", "/sdcard/" };
            for (String r : roots) if (p.startsWith(r)) { p = p.substring(r.length()); break; }
        }
        while (p.endsWith("/")) p = p.substring(0, p.length() - 1);
        return p;
    }

    private boolean hasAudioPermission() {
        return getPermissionState(permissionAlias()) == PermissionState.GRANTED;
    }

    /** Folders that contain songs, with counts: [{name, path, count}] (exact folder, sub-folders are separate rows). */
    @PluginMethod
    public void listFolders(PluginCall call) {
        if (!hasAudioPermission()) { requestPermissionForAlias(permissionAlias(), call, "foldersPermission"); return; }
        doFolders(call);
    }

    @PermissionCallback
    private void foldersPermission(PluginCall call) {
        if (hasAudioPermission()) doFolders(call); else call.reject("Permission to read music was denied.");
    }

    private void doFolders(PluginCall call) {
        String col = Build.VERSION.SDK_INT >= 29 ? MediaStore.Audio.Media.RELATIVE_PATH : MediaStore.Audio.Media.DATA;
        Map<String, Integer> counts = new LinkedHashMap<>();
        try (Cursor c = getContext().getContentResolver().query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                new String[] { col }, MediaStore.Audio.Media.IS_MUSIC + " != 0", null, null)) {
            if (c != null) while (c.moveToNext()) {
                String f = folderOf(c.getString(0));
                if (f.isEmpty()) continue;
                counts.put(f, counts.containsKey(f) ? counts.get(f) + 1 : 1);
            }
        } catch (Exception e) { call.reject("Could not list folders: " + e.getMessage()); return; }
        JSArray out = new JSArray();
        for (Map.Entry<String, Integer> e : counts.entrySet()) {
            JSObject o = new JSObject();
            String path = e.getKey();
            o.put("path", path);
            o.put("name", path.substring(path.lastIndexOf('/') + 1));
            o.put("count", e.getValue());
            out.put(o);
        }
        JSObject result = new JSObject();
        result.put("folders", out);
        call.resolve(result);
    }

    /**
     * Opens Android's folder picker inside Music (never at the storage root, which Android refuses with
     * "Can't use this folder") and remembers the choice. Returns the folder as a MediaStore path.
     */
    @PluginMethod
    public void pickFolder(PluginCall call) {
        try { // make sure Music/moxplaylitz-music exists so the picker can open inside it
            java.io.File music = android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_MUSIC);
            if (!music.exists()) music.mkdirs();
            new java.io.File(music, "moxplaylitz-music").mkdirs();
        } catch (Exception ignored) { }
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.putExtra(DocumentsContract.EXTRA_INITIAL_URI,
            DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:Music"));
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        startActivityForResult(call, intent, "folderResult");
    }

    @ActivityCallback
    private void folderResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("No folder chosen.");
            return;
        }
        final Uri tree = result.getData().getData();
        try { // remember the folder across restarts
            getContext().getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Exception ignored) { }
        String id = DocumentsContract.getTreeDocumentId(tree);          // e.g. "primary:Music/Slp"
        final String rel = id.contains(":") ? id.substring(id.indexOf(':') + 1) : "";
        // Read the chosen folder directly (no dependence on MediaStore having indexed the files) on a worker thread.
        new Thread(() -> {
            try {
                JSObject out = new JSObject();
                out.put("uri", tree.toString());
                out.put("path", rel);
                JSArray found = new JSArray();
                out.put("tracks", scanTree(tree, rel, found));
                out.put("playlists", found);
                call.resolve(out);
            } catch (Exception e) {
                call.reject("Could not read that folder: " + e.getMessage());
            }
        }).start();
    }

    private static boolean isPlaylistFile(String name, String mime) {
        if (name != null && name.toLowerCase().matches(".*\\.(m3u|m3u8)$")) return true;
        return mime != null && (mime.equals("audio/x-mpegurl") || mime.equals("audio/mpegurl") || mime.equals("application/vnd.apple.mpegurl"));
    }

    /** Reads a small text file (playlist), up to 2 MB. */
    private String readText(ContentResolver cr, Uri uri) {
        try (InputStream in = cr.openInputStream(uri)) {
            if (in == null) return null;
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192]; int n, total = 0;
            while ((n = in.read(buf)) > 0 && total < 2000000) { bo.write(buf, 0, n); total += n; }
            return bo.toString("UTF-8");
        } catch (Exception e) { return null; }
    }

    /** Playlists (.m3u / .m3u8) that Android's media index knows about: [{name, folder, text}]. */
    @PluginMethod
    public void listPlaylists(PluginCall call) {
        if (!hasAudioPermission()) { requestPermissionForAlias(permissionAlias(), call, "playlistsPermission"); return; }
        doPlaylists(call);
    }

    @PermissionCallback
    private void playlistsPermission(PluginCall call) {
        if (hasAudioPermission()) doPlaylists(call); else call.reject("Permission to read music was denied.");
    }

    private void doPlaylists(PluginCall call) {
        ContentResolver cr = getContext().getContentResolver();
        Uri files = MediaStore.Files.getContentUri("external");
        String col = Build.VERSION.SDK_INT >= 29 ? MediaStore.Files.FileColumns.RELATIVE_PATH : MediaStore.Files.FileColumns.DATA;
        JSArray out = new JSArray();
        try (Cursor c = cr.query(files, new String[] { MediaStore.Files.FileColumns._ID, MediaStore.Files.FileColumns.DISPLAY_NAME, col },
                "LOWER(" + MediaStore.Files.FileColumns.DISPLAY_NAME + ") LIKE ? OR LOWER(" + MediaStore.Files.FileColumns.DISPLAY_NAME + ") LIKE ?",
                new String[] { "%.m3u", "%.m3u8" }, null)) {
            if (c != null) while (c.moveToNext() && out.length() < 200) {
                String text = readText(cr, ContentUris.withAppendedId(files, c.getLong(0)));
                if (text == null) continue;
                JSObject pl = new JSObject();
                pl.put("name", c.getString(1));
                pl.put("folder", folderOf(c.getString(2)));
                pl.put("text", text);
                out.put(pl);
            }
        } catch (Exception e) { /* playlists are optional: return what we have */ }
        JSObject result = new JSObject();
        result.put("playlists", out);
        call.resolve(result);
    }

    private static boolean isAudio(String name, String mime) {
        if (mime != null && mime.startsWith("audio/")) return true;
        return name != null && name.toLowerCase().matches(".*\\.(mp3|m4a|aac|wav|flac|ogg|oga|opus)$");
    }

    /** Walks the picked folder (and sub-folders) through the Storage Access Framework and returns the songs in it. */
    private JSArray scanTree(Uri tree, String rootRel, JSArray playlistsOut) {
        ContentResolver cr = getContext().getContentResolver();
        JSArray out = new JSArray();
        ArrayDeque<String[]> stack = new ArrayDeque<>();
        stack.push(new String[] { DocumentsContract.getTreeDocumentId(tree), rootRel });
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        int count = 0;
        // Songs Android has already indexed play through their normal media address (most reliable); the rest use the folder address.
        Map<String, Long> indexed = new HashMap<>();
        if (Build.VERSION.SDK_INT >= 29) {
            try (Cursor mc = cr.query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,
                    new String[] { MediaStore.Audio.Media._ID, MediaStore.Audio.Media.DISPLAY_NAME, MediaStore.Audio.Media.RELATIVE_PATH },
                    MediaStore.Audio.Media.RELATIVE_PATH + " LIKE ?", new String[] { (rootRel.isEmpty() ? "" : rootRel + "/") + "%" }, null)) {
                if (mc != null) while (mc.moveToNext()) {
                    String rp = mc.getString(2) == null ? "" : mc.getString(2);
                    while (rp.endsWith("/")) rp = rp.substring(0, rp.length() - 1);
                    indexed.put(rp + "/" + mc.getString(1), mc.getLong(0));
                }
            } catch (Exception ignored) { }
        }
        while (!stack.isEmpty() && count < 3000) {
            String[] cur = stack.pop();
            Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, cur[0]);
            try (Cursor c = cr.query(children, new String[] {
                DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE, DocumentsContract.Document.COLUMN_SIZE,
                DocumentsContract.Document.COLUMN_LAST_MODIFIED }, null, null, null)) {
                if (c == null) continue;
                while (c.moveToNext() && count < 3000) {
                    String docId = c.getString(0), name = c.getString(1), mime = c.getString(2);
                    if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                        stack.push(new String[] { docId, cur[1].isEmpty() ? name : cur[1] + "/" + name });
                        continue;
                    }
                    if (isPlaylistFile(name, mime)) {                       // .m3u / .m3u8 next to the songs (e.g. from AM2A)
                        String text = readText(cr, DocumentsContract.buildDocumentUriUsingTree(tree, docId));
                        if (text != null) { JSObject pl = new JSObject(); pl.put("name", name); pl.put("folder", cur[1]); pl.put("text", text); playlistsOut.put(pl); }
                        continue;
                    }
                    if (!isAudio(name, mime)) continue;
                    Uri doc = DocumentsContract.buildDocumentUriUsingTree(tree, docId);
                    String title = null, artist = null, album = null; double dur = 0;
                    try {
                        mmr.setDataSource(getContext(), doc);
                        title = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE);
                        artist = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST);
                        album = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM);
                        String d = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                        if (d != null) dur = Long.parseLong(d) / 1000.0;
                    } catch (Exception ignored) { }
                    if (title == null || title.trim().isEmpty()) title = name == null ? "" : name.replaceAll("\\.[^.]+$", "");
                    JSObject item = new JSObject();
                    Long mid = indexed.get(cur[1] + "/" + name);
                    if (mid != null) {
                        item.put("id", mid);
                        item.put("uri", ContentUris.withAppendedId(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, mid).toString());
                    } else {
                        item.put("id", 5000000000L + (docId.hashCode() & 0x7fffffffL));   // never collides with MediaStore ids
                        item.put("uri", doc.toString());
                    }
                    item.put("name", name);
                    item.put("title", title);
                    item.put("artist", artist == null || "<unknown>".equals(artist) ? "" : artist);
                    item.put("album", album == null ? "" : album);
                    item.put("duration", dur);
                    item.put("size", c.getLong(3));
                    item.put("added", c.getLong(4) / 1000);
                    item.put("mime", mime);
                    item.put("folder", cur[1]);
                    out.put(item);
                    count++;
                }
            } catch (Exception ignored) { }
        }
        try { mmr.release(); } catch (Exception ignored) { }
        return out;
    }
}
