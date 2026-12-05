package com.dynm0x.m0xplaylitz;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.provider.DocumentsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import java.util.LinkedHashMap;
import java.util.Map;
import android.content.ContentUris;
import android.database.Cursor;
import android.net.Uri;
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
                    item.put("folder", folderOf(cursor.getString(9)));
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
        Uri tree = result.getData().getData();
        try { // remember the folder across restarts
            getContext().getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } catch (Exception ignored) { }
        String id = DocumentsContract.getTreeDocumentId(tree);          // e.g. "primary:Music/Slp"
        String rel = id.contains(":") ? id.substring(id.indexOf(':') + 1) : "";
        JSObject out = new JSObject();
        out.put("uri", tree.toString());
        out.put("path", rel);
        call.resolve(out);
    }
}
