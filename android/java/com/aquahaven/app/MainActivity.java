package com.aquahaven.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * AquaHaven app shell. The game is bundled in assets/www and served to the
 * WebView from a fixed local origin, so it runs offline. When a newer web
 * update exists, the game can download it and store it in filesDir/web. That
 * folder is served before the bundled copy, so updates need no new APK.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START_URL = "https://" + HOST + "/play.html";
    private static final String MANIFEST_URL = "https://aquaticfarm.vercel.app/version.json";
    private static final long MAX_ZIP_BYTES = 40L * 1024 * 1024;
    private WebView web;
    private File overlayDir;
    private volatile boolean updating = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        int bg = Color.parseColor("#071a26");
        getWindow().setStatusBarColor(bg);
        getWindow().setNavigationBarColor(bg);

        overlayDir = new File(getFilesDir(), "web");
        // A new APK already carries fresh files, so drop any older web update.
        SharedPreferences prefs = getSharedPreferences("update", MODE_PRIVATE);
        long appCode = installedVersionCode();
        if (prefs.getLong("base", 0) != appCode) {
            deleteTree(overlayDir);
            prefs.edit().putLong("base", appCode).apply();
        }

        web = new WebView(this);
        web.setBackgroundColor(bg);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setWebViewClient(new LocalClient());
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new UpdateBridge(), "AquaHavenUpdate");
        setContentView(web);

        if (state == null) {
            web.loadUrl(START_URL);
        } else {
            web.restoreState(state);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    private long installedVersionCode() {
        try {
            PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= 28) return pi.getLongVersionCode();
            return pi.versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    private static void deleteTree(File f) {
        if (f == null || !f.exists()) return;
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) for (File k : kids) deleteTree(k);
        }
        f.delete();
    }

    private static String httpGetText(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(6000);
        c.setReadTimeout(6000);
        c.setRequestProperty("Cache-Control", "no-cache");
        c.setRequestProperty("Accept", "application/json");
        try {
            if (c.getResponseCode() != 200) return null;
            InputStream in = c.getInputStream();
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0 && bos.size() < 65536) bos.write(buf, 0, n);
            in.close();
            return bos.toString("UTF-8");
        } finally {
            c.disconnect();
        }
    }

    /** Game code calls this bridge for in-app updates. */
    public class UpdateBridge {
        @JavascriptInterface
        public void check(final int currentCode) {
            new Thread(() -> {
                String raw = null;
                try {
                    raw = httpGetText(MANIFEST_URL + "?t=" + System.currentTimeMillis());
                } catch (Exception ignored) {
                    // Offline: the game starts normally.
                }
                String arg = "null";
                if (raw != null) {
                    try {
                        new JSONObject(raw);
                        arg = raw;
                    } catch (Exception ignored) {
                        arg = "null";
                    }
                }
                final String js = "window.__ahUpdateCheck && window.__ahUpdateCheck(" + arg + ")";
                runOnUiThread(() -> {
                    if (web != null) web.evaluateJavascript(js, null);
                });
            }, "ah-update-check").start();
        }

        @JavascriptInterface
        public void download(final String url) {
            if (updating) return;
            updating = true;
            new Thread(() -> applyUpdate(url), "ah-update-download").start();
        }
    }

    private void jsProgress(final int pct) {
        runOnUiThread(() -> {
            if (web != null) {
                web.evaluateJavascript("window.__ahUpdateProgress && window.__ahUpdateProgress(" + pct + ")", null);
            }
        });
    }

    private void applyUpdate(String url) {
        File zipFile = new File(getCacheDir(), "ah-update.zip");
        File tmpDir = new File(getFilesDir(), "web_tmp");
        try {
            if (url == null || !url.startsWith("https://")) throw new IOException("Bad update link.");
            deleteTree(tmpDir);
            if (!tmpDir.mkdirs()) throw new IOException("No storage for the update.");

            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(20000);
            c.setRequestProperty("Cache-Control", "no-cache");
            try {
                if (c.getResponseCode() != 200) throw new IOException("The update server did not answer.");
                long total = c.getContentLengthLong();
                if (total > MAX_ZIP_BYTES) throw new IOException("The update file is too big.");
                InputStream in = c.getInputStream();
                FileOutputStream out = new FileOutputStream(zipFile);
                byte[] buf = new byte[8192];
                long got = 0;
                int lastPct = -1;
                int n;
                while ((n = in.read(buf)) > 0) {
                    got += n;
                    if (got > MAX_ZIP_BYTES) throw new IOException("The update file is too big.");
                    out.write(buf, 0, n);
                    if (total > 0) {
                        int pct = (int) Math.min(95, got * 95 / total);
                        if (pct >= lastPct + 8) {
                            lastPct = pct;
                            jsProgress(pct);
                        }
                    }
                }
                out.close();
                in.close();
            } finally {
                c.disconnect();
            }

            // Unzip into a temp folder first. Keep only safe, relative paths.
            int files = 0;
            try (ZipInputStream zin = new ZipInputStream(new FileInputStream(zipFile))) {
                ZipEntry e;
                byte[] buf = new byte[8192];
                while ((e = zin.getNextEntry()) != null) {
                    String name = e.getName();
                    if (e.isDirectory()) continue;
                    if (name == null || name.length() == 0 || name.startsWith("/")
                            || name.contains("\\") || name.contains("..")) continue;
                    File dest = new File(tmpDir, name);
                    File parent = dest.getParentFile();
                    if (parent != null && !parent.exists() && !parent.mkdirs()) {
                        throw new IOException("Could not unpack the update.");
                    }
                    try (FileOutputStream out = new FileOutputStream(dest)) {
                        int n;
                        while ((n = zin.read(buf)) > 0) out.write(buf, 0, n);
                    }
                    files++;
                }
            }
            zipFile.delete();
            if (files < 3 || !new File(tmpDir, "play.html").isFile()
                    || !new File(tmpDir, "game.js").isFile()) {
                throw new IOException("The update file is not complete.");
            }

            // Swap the new files into place. They are served before the bundled copy.
            deleteTree(overlayDir);
            if (!tmpDir.renameTo(overlayDir)) {
                throw new IOException("Could not finish the update.");
            }
            updating = false;
            jsProgress(100);
            runOnUiThread(() -> web.postDelayed(() -> {
                if (web != null) web.loadUrl(START_URL);
            }, 350));
        } catch (Exception ex) {
            zipFile.delete();
            deleteTree(tmpDir);
            updating = false;
            final String msg = ex.getMessage() != null ? ex.getMessage() : "The update failed.";
            final String js = "window.__ahUpdateFail && window.__ahUpdateFail(" + JSONObject.quote(msg) + ")";
            runOnUiThread(() -> {
                if (web != null) web.evaluateJavascript(js, null);
            });
        }
    }

    private static String mimeOf(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/manifest+json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".woff")) return "font/woff";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".ogg")) return "audio/ogg";
        return "application/octet-stream";
    }

    private static boolean isText(String mime) {
        return mime.startsWith("text/") || mime.equals("application/json")
            || mime.equals("application/manifest+json") || mime.equals("image/svg+xml");
    }

    private class LocalClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri == null || !HOST.equals(uri.getHost())) return null;

            String path = uri.getPath();
            if (path == null || path.length() == 0 || path.equals("/")) path = "/play.html";
            while (path.startsWith("/")) path = path.substring(1);

            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-cache");
            headers.put("Access-Control-Allow-Origin", "*");

            if (path.contains("..")) return notFound(headers);

            String mime = mimeOf(path);
            String encoding = isText(mime) ? "utf-8" : null;
            // A downloaded update is served before the bundled copy.
            if (overlayDir != null) {
                File f = new File(overlayDir, path);
                if (f.isFile()) {
                    try {
                        return new WebResourceResponse(mime, encoding, 200, "OK", headers,
                            new FileInputStream(f));
                    } catch (IOException ignored) {
                        // Fall through to the bundled file.
                    }
                }
            }
            try {
                InputStream in = getAssets().open("www/" + path);
                return new WebResourceResponse(mime, encoding, 200, "OK", headers, in);
            } catch (IOException e) {
                return notFound(headers);
            }
        }

        private WebResourceResponse notFound(Map<String, String> headers) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                headers, new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri uri = request.getUrl();
            if (uri != null && HOST.equals(uri.getHost())) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, uri));
            } catch (Exception ignored) {
                // No browser installed: stay in the app.
            }
            return true;
        }
    }
}
