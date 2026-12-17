package com.p2p.orderbook;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.ContentObserver;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;

import org.json.JSONArray;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/**
 * Optional: watches the phone gallery for NEW screenshots (only when the user turns it on in Settings and allows photo access).
 * A new screenshot is copied into the app's private folder and queued; Smart intake reads it when Pexai is open,
 * or a notification asks to open it. Nothing leaves the phone from here.
 */
public class ShotWatch {
    static final String KEY = "shotwatch", Q = "shotq", LAST = "shotlast";
    static final String CH = "shot_in";
    static final int NID = 9410;
    static ContentObserver obs;
    static Handler h;
    static Context app;

    static SharedPreferences sp(Context c) { return NightAlarmService.sp(c); }

    static boolean hasPerm(Context c) {
        try {
            String p = Build.VERSION.SDK_INT >= 33 ? "android.permission.READ_MEDIA_IMAGES" : "android.permission.READ_EXTERNAL_STORAGE";
            return c.checkSelfPermission(p) == android.content.pm.PackageManager.PERMISSION_GRANTED;
        } catch (Throwable e) { return false; }
    }

    static boolean isOn(Context c) { return sp(c).getBoolean(KEY, false); }

    /** "on" = watching, "off" = switched off, "perm" = switched on but photo access not allowed yet. */
    static String state(Context c) { return !isOn(c) ? "off" : hasPerm(c) ? "on" : "perm"; }

    static synchronized void sync(Context c) {
        app = c.getApplicationContext();
        if (isOn(c) && hasPerm(c)) start(app); else stop(app);
    }

    static synchronized void start(final Context c) {
        if (obs != null) return;
        try {
            h = new Handler(Looper.getMainLooper());
            // remember where we are, so old screenshots are never pulled in
            if (sp(c).getLong(LAST, 0) == 0) sp(c).edit().putLong(LAST, newest(c)).apply();
            obs = new ContentObserver(h) {
                @Override public void onChange(boolean self) {
                    h.removeCallbacks(scanRun);
                    h.postDelayed(scanRun, 1500);
                }
            };
            c.getContentResolver().registerContentObserver(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, true, obs);
        } catch (Throwable e) { obs = null; }
    }

    static synchronized void stop(Context c) {
        try { if (obs != null) c.getContentResolver().unregisterContentObserver(obs); } catch (Throwable e) { }
        obs = null;
    }

    static final Runnable scanRun = new Runnable() {
        @Override public void run() {
            final Context c = app;
            if (c == null) return;
            new Thread(new Runnable() { @Override public void run() { scan(c); } }).start();
        }
    };

    static long newest(Context c) {
        Cursor q = null;
        try {
            q = c.getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, new String[]{MediaStore.Images.Media._ID},
                    null, null, MediaStore.Images.Media._ID + " DESC LIMIT 1");
            if (q != null && q.moveToFirst()) return q.getLong(0);
        } catch (Throwable e) {
        } finally { try { if (q != null) q.close(); } catch (Throwable e) { } }
        return 0;
    }

    static boolean isShot(String name, String rel) {
        String n = name == null ? "" : name.toLowerCase(java.util.Locale.US);
        String r = rel == null ? "" : rel.toLowerCase(java.util.Locale.US);
        return n.contains("screenshot") || r.contains("screenshot");
    }

    static void scan(Context c) {
        if (!isOn(c) || !hasPerm(c)) return;
        long last = sp(c).getLong(LAST, 0);
        long top = last;
        int added = 0;
        boolean retry = false;
        Cursor q = null;
        try {
            q = c.getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, null,
                    MediaStore.Images.Media._ID + " > ?", new String[]{String.valueOf(last)}, MediaStore.Images.Media._ID + " ASC");
            if (q == null) return;
            int iId = q.getColumnIndex(MediaStore.Images.Media._ID);
            int iName = q.getColumnIndex(MediaStore.Images.Media.DISPLAY_NAME);
            int iRel = q.getColumnIndex("relative_path");
            int iData = q.getColumnIndex("_data");
            int iPend = q.getColumnIndex("is_pending");
            int iMime = q.getColumnIndex(MediaStore.Images.Media.MIME_TYPE);
            while (q.moveToNext() && added < 5) {
                long id = q.getLong(iId);
                String name = iName >= 0 ? q.getString(iName) : "";
                String rel = iRel >= 0 ? q.getString(iRel) : (iData >= 0 ? q.getString(iData) : "");
                if (iPend >= 0 && q.getInt(iPend) == 1) { retry = true; continue; }
                if (id > top) top = id;
                if (!isShot(name, rel)) continue;
                String mt = iMime >= 0 ? q.getString(iMime) : "image/png";
                String ext = mt != null && mt.contains("jpeg") ? "jpg" : mt != null && mt.contains("webp") ? "webp" : "png";
                File d = new File(c.getFilesDir(), "blobs");
                if (!d.exists()) d.mkdirs();
                File out = new File(d, "share_" + System.currentTimeMillis() + "_w" + added + "." + ext);
                long tot = 0;
                try (InputStream in = c.getContentResolver().openInputStream(ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id));
                     OutputStream os = new FileOutputStream(out)) {
                    if (in == null) continue;
                    byte[] buf = new byte[16384]; int r;
                    while ((r = in.read(buf)) > 0) { tot += r; if (tot > 25L * 1024 * 1024) break; os.write(buf, 0, r); }
                } catch (Exception e) { tot = 0; }
                if (tot <= 0) { out.delete(); retry = true; top = Math.min(top, id - 1); continue; }
                push(c, out.getName());
                added++;
            }
        } catch (Throwable e) {
        } finally { try { if (q != null) q.close(); } catch (Throwable e) { } }
        sp(c).edit().putLong(LAST, top).apply();
        if (retry && h != null) h.postDelayed(scanRun, 2500);
        if (added > 0) deliver(c);
    }

    /** Pulls the newest screenshots of the last few hours from the gallery (on request). Returns how many were queued. */
    static int recent(Context c, int hours, int max) {
        if (!hasPerm(c)) return -1;
        int added = 0;
        Cursor q = null;
        try {
            long since = System.currentTimeMillis() / 1000 - Math.max(1, hours) * 3600L;
            q = c.getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, null,
                    MediaStore.Images.Media.DATE_ADDED + " >= ?", new String[]{String.valueOf(since)}, MediaStore.Images.Media.DATE_ADDED + " ASC");
            if (q == null) return 0;
            int iId = q.getColumnIndex(MediaStore.Images.Media._ID);
            int iName = q.getColumnIndex(MediaStore.Images.Media.DISPLAY_NAME);
            int iRel = q.getColumnIndex("relative_path");
            int iData = q.getColumnIndex("_data");
            int iPend = q.getColumnIndex("is_pending");
            int iMime = q.getColumnIndex(MediaStore.Images.Media.MIME_TYPE);
            java.util.ArrayList<long[]> ids = new java.util.ArrayList<>();
            java.util.ArrayList<String> mts = new java.util.ArrayList<>();
            while (q.moveToNext()) {
                if (iPend >= 0 && q.getInt(iPend) == 1) continue;
                String name = iName >= 0 ? q.getString(iName) : "";
                String rel = iRel >= 0 ? q.getString(iRel) : (iData >= 0 ? q.getString(iData) : "");
                if (!isShot(name, rel)) continue;
                ids.add(new long[]{q.getLong(iId)});
                mts.add(iMime >= 0 ? q.getString(iMime) : "image/png");
            }
            int from = Math.max(0, ids.size() - max); // the newest ones
            File d = new File(c.getFilesDir(), "blobs");
            if (!d.exists()) d.mkdirs();
            for (int k = from; k < ids.size(); k++) {
                String mt = mts.get(k);
                String ext = mt != null && mt.contains("jpeg") ? "jpg" : mt != null && mt.contains("webp") ? "webp" : "png";
                File out = new File(d, "share_" + System.currentTimeMillis() + "_g" + k + "." + ext);
                long tot = 0;
                try (InputStream in = c.getContentResolver().openInputStream(ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, ids.get(k)[0]));
                     OutputStream os = new FileOutputStream(out)) {
                    if (in == null) continue;
                    byte[] buf = new byte[16384]; int r;
                    while ((r = in.read(buf)) > 0) { tot += r; if (tot > 25L * 1024 * 1024) break; os.write(buf, 0, r); }
                } catch (Exception e) { tot = 0; }
                if (tot <= 0) { out.delete(); continue; }
                push(c, out.getName());
                added++;
            }
        } catch (Throwable e) {
        } finally { try { if (q != null) q.close(); } catch (Throwable e) { } }
        return added;
    }

    static synchronized void push(Context c, String name) {
        try {
            SharedPreferences p = sp(c);
            JSONArray a = new JSONArray(p.getString(Q, "[]"));
            a.put(name);
            JSONArray b = new JSONArray();
            for (int i = Math.max(0, a.length() - 10); i < a.length(); i++) b.put(a.get(i));
            p.edit().putString(Q, b.toString()).apply();
        } catch (Throwable e) { }
    }

    static synchronized JSONArray take(Context c) {
        try {
            SharedPreferences p = sp(c);
            JSONArray a = new JSONArray(p.getString(Q, "[]"));
            p.edit().putString(Q, "[]").apply();
            return a;
        } catch (Throwable e) { return new JSONArray(); }
    }

    static void deliver(Context c) {
        final MainActivity m = MainActivity.live;
        if (m != null && MainActivity.resumed) {
            m.runOnUiThread(new Runnable() { @Override public void run() { m.drainShots(); } });
            return;
        }
        notifyShot(c);
    }

    static void notifyShot(Context c) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null)
                nm.createNotificationChannel(new NotificationChannel(CH, "New screenshots", NotificationManager.IMPORTANCE_DEFAULT));
            Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi = PendingIntent.getActivity(c, 9, open, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
            b.setSmallIcon(android.R.drawable.stat_notify_more).setContentTitle("New screenshot")
                    .setContentText("Tap to read it in Pexai Smart intake").setContentIntent(pi).setAutoCancel(true);
            nm.notify(NID, b.build());
        } catch (Throwable e) { }
    }

    static void clearNote(Context c) {
        try { ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(NID); } catch (Throwable e) { }
    }
}
