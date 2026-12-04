package com.dynm0x.m0xplaylitz

import android.Manifest
import android.content.ContentUris
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "MusicScanner",
    permissions = [
        Permission(alias = "audio", strings = [Manifest.permission.READ_MEDIA_AUDIO]),
        Permission(alias = "storage", strings = [Manifest.permission.READ_EXTERNAL_STORAGE])
    ]
)
class MusicScannerPlugin : Plugin() {
    private fun alias() = if (Build.VERSION.SDK_INT >= 33) "audio" else "storage"

    private fun withAudioPermission(call: PluginCall, action: () -> Unit) {
        if (getPermissionState(alias()) == PermissionState.GRANTED) action()
        else requestPermissionForAlias(alias(), call, "permissionCallback")
    }

    @PermissionCallback
    private fun permissionCallback(call: PluginCall) {
        if (getPermissionState(alias()) == PermissionState.GRANTED) {
            when (call.getString("action")) {
                "folders" -> doScanMusicFolders(call)
                else -> doScan(call)
            }
        } else call.reject("Permission to read audio was denied.")
    }

    @PluginMethod
    fun scan(call: PluginCall) {
        call.getData().put("action", "scan")
        withAudioPermission(call) { doScan(call) }
    }

    @PluginMethod
    fun scanMusicFolders(call: PluginCall) {
        call.getData().put("action", "folders")
        withAudioPermission(call) { doScanMusicFolders(call) }
    }

    private fun doScanMusicFolders(call: PluginCall) {
        if (Build.VERSION.SDK_INT < 29) {
            call.reject("Selective folder listing requires Android 10 or newer.")
            return
        }
        val groups = linkedMapOf<String, Int>()
        val projection = arrayOf(MediaStore.Audio.Media.RELATIVE_PATH)
        val selection = "${MediaStore.Audio.Media.IS_MUSIC} != 0 AND (${MediaStore.Audio.Media.RELATIVE_PATH} LIKE ? OR ${MediaStore.Audio.Media.RELATIVE_PATH} LIKE ?)"
        val args = arrayOf("Music/%", "Download/%")
        try {
            getContext().contentResolver.query(MediaStore.Audio.Media.EXTERNAL_CONTENT_URI, projection, selection, args, null)?.use { c ->
                val col = c.getColumnIndex(MediaStore.Audio.Media.RELATIVE_PATH)
                while (c.moveToNext()) {
                    val rel = c.getString(col)?.trimEnd('/') ?: continue
                    val root = if (rel.startsWith("Music/")) "Music" else if (rel.startsWith("Download/")) "Download" else continue
                    val sub = rel.removePrefix("$root/")
                    if (sub.isBlank()) continue
                    val path = "$root/$sub"
                    groups[path] = (groups[path] ?: 0) + 1
                }
            }
            val folders = JSArray()
            groups.toSortedMap(String.CASE_INSENSITIVE_ORDER).forEach { (path, count) ->
                val item = JSObject()
                item.put("name", path.substringAfterLast('/'))
                item.put("path", path)
                item.put("count", count)
                folders.put(item)
            }
            val result = JSObject()
            result.put("folders", folders)
            call.resolve(result)
        } catch (e: Exception) {
            call.reject("Could not list music folders: ${e.message}", e)
        }
    }

    private fun doScan(call: PluginCall) {
        val all = call.getBoolean("all", false) ?: false
        val folder = call.getString("folder", "") ?: ""
        val collection: Uri = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI
        val projection = arrayOf(
            MediaStore.Audio.Media._ID, MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.TITLE, MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM, MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.SIZE, MediaStore.Audio.Media.DATE_ADDED,
            MediaStore.Audio.Media.MIME_TYPE,
            if (Build.VERSION.SDK_INT >= 29) MediaStore.Audio.Media.RELATIVE_PATH else MediaStore.Audio.Media.DATA
        )
        val selection: String
        val args: Array<String>?
        when {
            all -> { selection = "${MediaStore.Audio.Media.IS_MUSIC} != 0"; args = null }
            folder.isNotBlank() && Build.VERSION.SDK_INT >= 29 -> {
                selection = "${MediaStore.Audio.Media.RELATIVE_PATH} LIKE ?"
                args = arrayOf("$folder/%")
            }
            folder.isNotBlank() -> {
                selection = "${MediaStore.Audio.Media.DATA} LIKE ?"; args = arrayOf("%/$folder/%")
            }
            Build.VERSION.SDK_INT >= 29 -> {
                selection = "${MediaStore.Audio.Media.RELATIVE_PATH} LIKE ?"; args = arrayOf("Music/%")
            }
            else -> {
                selection = "${MediaStore.Audio.Media.DATA} LIKE ?"; args = arrayOf("%/Music/%")
            }
        }
        val list = JSArray()
        try {
            getContext().contentResolver.query(collection, projection, selection, args, "${MediaStore.Audio.Media.TITLE} COLLATE NOCASE ASC")?.use { c ->
                while (c.moveToNext()) {
                    val id = c.getLong(0)
                    val item = JSObject()
                    item.put("id", id)
                    item.put("uri", ContentUris.withAppendedId(collection, id).toString())
                    item.put("name", c.getString(1))
                    item.put("title", c.getString(2))
                    val artist = c.getString(3)
                    item.put("artist", if (artist == null || artist == "<unknown>") "" else artist)
                    item.put("album", c.getString(4))
                    item.put("duration", c.getLong(5) / 1000.0)
                    item.put("size", c.getLong(6))
                    item.put("added", c.getLong(7))
                    item.put("mime", c.getString(8))
                    item.put("filePath", c.getString(9) ?: "")
                    list.put(item)
                }
            }
            val result = JSObject()
            result.put("tracks", list)
            call.resolve(result)
        } catch (e: Exception) {
            call.reject("Could not read your music: ${e.message}", e)
        }
    }
}
