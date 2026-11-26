package com.rectipdf.dokumen;

import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Berkas yang dikirim aplikasi lain ke Tapak Dokumen:
 *  - "Buka dengan" (ACTION_VIEW) dari WhatsApp, Gmail, File Manager, Drive
 *  - "Bagikan ke" (ACTION_SEND)
 * getPending() → { uri, name, size, mime } atau kosong; event "file" untuk berkas yang datang saat aplikasi terbuka.
 * Isi berkas dibaca dari JavaScript lewat Capacitor.convertFileSrc(uri).
 */
@CapacitorPlugin(name = "DocFile")
public class DocFilePlugin extends Plugin {
    private JSObject pending = null;

    @Override
    public void load() {
        pending = parse(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        JSObject info = parse(intent);
        if (info != null) {
            if (hasListeners("file")) notifyListeners("file", info);
            else pending = info;
        }
    }

    @PluginMethod
    public void getPending(PluginCall call) {
        JSObject r = pending != null ? pending : new JSObject();
        pending = null;
        call.resolve(r);
    }

    private JSObject parse(Intent intent) {
        if (intent == null) return null;
        Uri uri = null;
        String action = intent.getAction();
        if (Intent.ACTION_VIEW.equals(action)) uri = intent.getData();
        else if (Intent.ACTION_SEND.equals(action)) {
            Object s = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (s instanceof Uri) uri = (Uri) s;
        }
        if (uri == null) return null;
        JSObject o = new JSObject();
        o.put("uri", uri.toString());
        String mime = intent.getType();
        try { if (mime == null) mime = getContext().getContentResolver().getType(uri); } catch (Exception ignored) {}
        o.put("mime", mime);
        String name = null; long size = -1;
        if ("content".equals(uri.getScheme())) {
            try (Cursor c = getContext().getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }, null, null, null)) {
                if (c != null && c.moveToFirst()) {
                    int ni = c.getColumnIndex(OpenableColumns.DISPLAY_NAME), si = c.getColumnIndex(OpenableColumns.SIZE);
                    if (ni >= 0) name = c.getString(ni);
                    if (si >= 0 && !c.isNull(si)) size = c.getLong(si);
                }
            } catch (Exception ignored) {}
        }
        if (name == null) name = uri.getLastPathSegment();
        o.put("name", name);
        o.put("size", size);
        // hindari membuka berkas yang sama lagi saat activity dibuat ulang
        intent.setAction(Intent.ACTION_MAIN);
        return o;
    }
}
