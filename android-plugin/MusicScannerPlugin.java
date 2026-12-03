package com.dynm0x.m0xplaylitz;

import android.Manifest;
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
            MediaStore.Audio.Media.MIME_TYPE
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
}
