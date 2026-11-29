package fr.parolier.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.media.MediaPlayer;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;

/**
 * Coquille native de Parolier : une WebView plein écran qui affiche l'interface
 * (assets/www) et un pont JavaScript "Android" pour tout ce que le web ne sait
 * pas faire seul (fichiers, partage, micro, lecture audio).
 */
public class MainActivity extends Activity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String BASE = "https://" + HOST + "/";
    private static final String DATA_FILE = "parolier.json";
    private static final String BACKUP_FILE = "parolier.bak.json";

    private static final int REQ_EXPORT = 11;
    private static final int REQ_IMPORT = 12;
    private static final int REQ_MIC = 13;

    private WebView web;
    private boolean pageReady = false;
    private boolean backupDone = false;

    private String pendingExport;
    private String pendingSharedText;

    private MediaRecorder recorder;
    private String recName;
    private long recStart;

    private MediaPlayer player;
    private String playingName;

    private final Object fileLock = new Object();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#15131A"));
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (!HOST.equals(u.getHost())) return null;
                return serveAsset(u.getPath());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                Uri u = Uri.parse(url);
                if (HOST.equals(u.getHost())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException ignored) {
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                deliverSharedText();
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "Android");

        handleIntent(getIntent());
        web.loadUrl(BASE + "index.html");
    }

    // ---------------------------------------------------------------- assets

    private WebResourceResponse serveAsset(String path) {
        if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
        if (path.contains("..")) return notFound();
        String mime = mimeFor(path);
        try {
            InputStream in = getAssets().open("www" + path);
            Map<String, String> headers = new HashMap<String, String>();
            headers.put("Cache-Control", "no-cache");
            return new WebResourceResponse(mime, "UTF-8", 200, "OK", headers, in);
        } catch (IOException e) {
            return notFound();
        }
    }

    private WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                new HashMap<String, String>(), null);
    }

    private static String mimeFor(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "text/plain";
    }

    // --------------------------------------------------------------- intents

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleIntent(intent);
        deliverSharedText();
    }

    private void handleIntent(Intent intent) {
        if (intent == null) return;
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            CharSequence t = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (t != null && t.length() > 0) pendingSharedText = t.toString();
        }
    }

    private void deliverSharedText() {
        if (pageReady && pendingSharedText != null) {
            emit("sharedText", JSONObject.quote(pendingSharedText));
            pendingSharedText = null;
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_EXPORT) {
            boolean ok = false;
            if (resultCode == RESULT_OK && data != null && data.getData() != null && pendingExport != null) {
                ok = writeToUri(data.getData(), pendingExport);
            }
            pendingExport = null;
            emit("exportDone", ok ? "true" : "false");
        } else if (requestCode == REQ_IMPORT) {
            if (resultCode == RESULT_OK && data != null && data.getData() != null) {
                String text = readFromUri(data.getData());
                emit("importData", text == null ? "null" : JSONObject.quote(text));
            } else {
                emit("importData", "null");
            }
        }
    }

    private boolean writeToUri(Uri uri, String content) {
        OutputStream out = null;
        try {
            try {
                out = getContentResolver().openOutputStream(uri, "wt");
            } catch (Exception e) {
                out = getContentResolver().openOutputStream(uri, "w");
            }
            if (out == null) return false;
            out.write(content.getBytes("UTF-8"));
            out.flush();
            return true;
        } catch (Exception e) {
            return false;
        } finally {
            if (out != null) try { out.close(); } catch (IOException ignored) { }
        }
    }

    private String readFromUri(Uri uri) {
        InputStream in = null;
        try {
            in = getContentResolver().openInputStream(uri);
            if (in == null) return null;
            return new String(readAll(in), "UTF-8");
        } catch (Exception e) {
            return null;
        } finally {
            if (in != null) try { in.close(); } catch (IOException ignored) { }
        }
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
        return bos.toByteArray();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        if (requestCode == REQ_MIC) {
            boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
            emit("micPermission", granted ? "true" : "false");
        }
    }

    // ------------------------------------------------------------- lifecycle

    @Override
    public void onBackPressed() {
        if (!pageReady) {
            super.onBackPressed();
            return;
        }
        web.evaluateJavascript("(window.onBack ? String(!!window.onBack()) : 'false')",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (value == null || !value.contains("true")) {
                            moveTaskToBack(true);
                        }
                    }
                });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (pageReady) web.evaluateJavascript("window.onAppPause && window.onAppPause()", null);
        stopPlayback(true);
    }

    @Override
    protected void onStop() {
        super.onStop();
        // Android coupe le micro des applis en arrière-plan : on termine proprement.
        if (recorder != null) {
            long d = finishRecording();
            emit("recordingStopped", String.valueOf(d));
        }
    }

    @Override
    protected void onDestroy() {
        stopPlayback(false);
        if (recorder != null) finishRecording();
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        emit("systemTheme", isSystemDark() ? "\"dark\"" : "\"light\"");
    }

    private boolean isSystemDark() {
        int mode = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES;
    }

    private void emit(final String type, final String jsonPayload) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web == null) return;
                web.evaluateJavascript("window.__native && window.__native(" + JSONObject.quote(type) + ","
                        + jsonPayload + ")", null);
            }
        });
    }

    // ------------------------------------------------------------- stockage

    private String readDataFile(String name) {
        synchronized (fileLock) {
            File f = new File(getFilesDir(), name);
            if (!f.exists()) return null;
            FileInputStream in = null;
            try {
                in = new FileInputStream(f);
                return new String(readAll(in), "UTF-8");
            } catch (IOException e) {
                return null;
            } finally {
                if (in != null) try { in.close(); } catch (IOException ignored) { }
            }
        }
    }

    private boolean writeDataFile(String name, String content) {
        synchronized (fileLock) {
            File dir = getFilesDir();
            File target = new File(dir, name);
            File tmp = new File(dir, name + ".tmp");
            // Une copie de sécurité par session, avant la première écriture.
            if (!backupDone && target.exists() && name.equals(DATA_FILE)) {
                copyFile(target, new File(dir, BACKUP_FILE));
                backupDone = true;
            }
            FileOutputStream out = null;
            try {
                out = new FileOutputStream(tmp);
                out.write(content.getBytes("UTF-8"));
                out.getFD().sync();
                out.close();
                out = null;
                return tmp.renameTo(target);
            } catch (IOException e) {
                return false;
            } finally {
                if (out != null) try { out.close(); } catch (IOException ignored) { }
            }
        }
    }

    private static void copyFile(File from, File to) {
        FileInputStream in = null;
        FileOutputStream out = null;
        try {
            in = new FileInputStream(from);
            out = new FileOutputStream(to);
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        } catch (IOException ignored) {
        } finally {
            if (in != null) try { in.close(); } catch (IOException ignored) { }
            if (out != null) try { out.close(); } catch (IOException ignored) { }
        }
    }

    // ---------------------------------------------------------------- audio

    static File audioDir(android.content.Context c) {
        File d = new File(c.getFilesDir(), "memos");
        if (!d.exists()) d.mkdirs();
        return d;
    }

    static boolean validName(String name) {
        return name != null && name.matches("[A-Za-z0-9_-]{1,80}\\.m4a");
    }

    private synchronized long finishRecording() {
        if (recorder == null) return -1;
        long duration = SystemClock.elapsedRealtime() - recStart;
        boolean ok = true;
        try {
            recorder.stop();
        } catch (RuntimeException e) {
            ok = false; // enregistrement trop court ou vide
        }
        recorder.release();
        recorder = null;
        if (!ok) {
            new File(audioDir(this), recName).delete();
            duration = -1;
        }
        recName = null;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
        });
        return duration;
    }

    private synchronized void stopPlayback(boolean notify) {
        if (player != null) {
            try {
                player.stop();
            } catch (RuntimeException ignored) {
            }
            player.release();
            player = null;
            String n = playingName;
            playingName = null;
            if (notify && n != null) emit("audioEnded", JSONObject.quote(n));
        }
    }

    // ---------------------------------------------------------------- pont JS

    private class Bridge {

        @JavascriptInterface
        public String loadData() {
            return readDataFile(DATA_FILE);
        }

        @JavascriptInterface
        public String loadBackup() {
            return readDataFile(BACKUP_FILE);
        }

        @JavascriptInterface
        public boolean saveData(String json) {
            return writeDataFile(DATA_FILE, json);
        }

        @JavascriptInterface
        public String takeSharedText() {
            String t = pendingSharedText;
            pendingSharedText = null;
            return t;
        }

        @JavascriptInterface
        public boolean isSystemDark() {
            return MainActivity.this.isSystemDark();
        }

        @JavascriptInterface
        public void setBars(final String color, final boolean lightBackground) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        int c = Color.parseColor(color);
                        Window w = getWindow();
                        w.setStatusBarColor(c);
                        w.setNavigationBarColor(c);
                        web.setBackgroundColor(c);
                        View decor = w.getDecorView();
                        int flags = decor.getSystemUiVisibility();
                        int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | 0x10 /* LIGHT_NAVIGATION_BAR (API 26) */;
                        if (lightBackground) flags |= light;
                        else flags &= ~light;
                        decor.setSystemUiVisibility(flags);
                    } catch (IllegalArgumentException ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void keepScreenOn(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void toast(final String msg) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void shareText(final String subject, final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("text/plain");
                    if (subject != null && !subject.isEmpty()) i.putExtra(Intent.EXTRA_SUBJECT, subject);
                    i.putExtra(Intent.EXTRA_TEXT, text);
                    try {
                        startActivity(Intent.createChooser(i, "Partager"));
                    } catch (ActivityNotFoundException ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void exportFile(final String fileName, final String mime, final String content) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    pendingExport = content;
                    Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType(mime);
                    i.putExtra(Intent.EXTRA_TITLE, fileName);
                    try {
                        startActivityForResult(i, REQ_EXPORT);
                    } catch (ActivityNotFoundException e) {
                        pendingExport = null;
                        emit("exportDone", "false");
                    }
                }
            });
        }

        @JavascriptInterface
        public void importFile() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    try {
                        startActivityForResult(i, REQ_IMPORT);
                    } catch (ActivityNotFoundException e) {
                        emit("importData", "null");
                    }
                }
            });
        }

        // ---- micro / mémos vocaux

        @JavascriptInterface
        public boolean hasMic() {
            return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
        }

        @JavascriptInterface
        public void requestMic() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_MIC);
                }
            });
        }

        @JavascriptInterface
        public boolean startRecording(String name) {
            if (!validName(name) || !hasMic()) return false;
            synchronized (MainActivity.this) {
                if (recorder != null) return false;
                stopPlayback(true);
                File f = new File(audioDir(MainActivity.this), name);
                MediaRecorder r = new MediaRecorder();
                try {
                    r.setAudioSource(MediaRecorder.AudioSource.MIC);
                    r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
                    r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
                    r.setAudioEncodingBitRate(128000);
                    r.setAudioSamplingRate(44100);
                    r.setOutputFile(f.getAbsolutePath());
                    r.prepare();
                    r.start();
                } catch (Exception e) {
                    r.release();
                    f.delete();
                    return false;
                }
                recorder = r;
                recName = name;
                recStart = SystemClock.elapsedRealtime();
            }
            keepScreenOn(true);
            return true;
        }

        @JavascriptInterface
        public long stopRecording() {
            return finishRecording();
        }

        @JavascriptInterface
        public int recordingLevel() {
            synchronized (MainActivity.this) {
                if (recorder == null) return 0;
                try {
                    return recorder.getMaxAmplitude();
                } catch (RuntimeException e) {
                    return 0;
                }
            }
        }

        @JavascriptInterface
        public boolean playAudio(final String name) {
            if (!validName(name)) return false;
            synchronized (MainActivity.this) {
                stopPlayback(true);
                File f = new File(audioDir(MainActivity.this), name);
                if (!f.exists()) return false;
                MediaPlayer p = new MediaPlayer();
                try {
                    p.setDataSource(f.getAbsolutePath());
                    p.prepare();
                } catch (Exception e) {
                    p.release();
                    return false;
                }
                p.setOnCompletionListener(new MediaPlayer.OnCompletionListener() {
                    @Override
                    public void onCompletion(MediaPlayer mp) {
                        stopPlayback(true);
                    }
                });
                p.start();
                player = p;
                playingName = name;
                return true;
            }
        }

        @JavascriptInterface
        public void stopAudio() {
            stopPlayback(true);
        }

        @JavascriptInterface
        public String audioProgress() {
            synchronized (MainActivity.this) {
                if (player == null) return "[0,0]";
                try {
                    return "[" + player.getCurrentPosition() + "," + player.getDuration() + "]";
                } catch (RuntimeException e) {
                    return "[0,0]";
                }
            }
        }

        @JavascriptInterface
        public boolean deleteAudio(String name) {
            if (!validName(name)) return false;
            if (name.equals(playingName)) stopPlayback(false);
            return new File(audioDir(MainActivity.this), name).delete();
        }

        @JavascriptInterface
        public void shareAudio(final String name, final String title) {
            if (!validName(name)) return;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Uri uri = Uri.parse("content://" + AudioProvider.AUTHORITY + "/" + name);
                    Intent i = new Intent(Intent.ACTION_SEND);
                    i.setType("audio/mp4");
                    i.putExtra(Intent.EXTRA_STREAM, uri);
                    if (title != null) i.putExtra(Intent.EXTRA_SUBJECT, title);
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    try {
                        startActivity(Intent.createChooser(i, "Partager le mémo"));
                    } catch (ActivityNotFoundException ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (PackageManager.NameNotFoundException e) {
                return "?";
            }
        }

        // ---- mises à jour automatiques

        @JavascriptInterface
        public String platform() {
            return "android";
        }

        @JavascriptInterface
        public int versionCode() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            } catch (PackageManager.NameNotFoundException e) {
                return 0;
            }
        }

        @JavascriptInterface
        public void checkUpdate(final String url) {
            if (!updateUrlAllowed(url)) {
                emit("updateInfo", "null");
                return;
            }
            new Thread(new Runnable() {
                @Override
                public void run() {
                    String text = null;
                    try {
                        HttpURLConnection c = open(url);
                        if (c.getResponseCode() == 200) text = new String(readAll(c.getInputStream()), "UTF-8");
                        c.disconnect();
                    } catch (Exception ignored) {
                    }
                    emit("updateInfo", text == null ? "null" : JSONObject.quote(text));
                }
            }).start();
        }

        @JavascriptInterface
        public void downloadUpdate(final String url, final String sha256) {
            if (!updateUrlAllowed(url) || sha256 == null || sha256.length() != 64) {
                emit("updateError", JSONObject.quote("adresse de téléchargement refusée"));
                return;
            }
            new Thread(new Runnable() {
                @Override
                public void run() {
                    File out = updateFile();
                    try {
                        HttpURLConnection c = open(url);
                        if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
                        long total = c.getContentLength();
                        MessageDigest md = MessageDigest.getInstance("SHA-256");
                        InputStream in = c.getInputStream();
                        FileOutputStream fo = new FileOutputStream(out);
                        byte[] buf = new byte[32768];
                        long done = 0;
                        int lastPct = -1;
                        int n;
                        try {
                            while ((n = in.read(buf)) > 0) {
                                fo.write(buf, 0, n);
                                md.update(buf, 0, n);
                                done += n;
                                if (total > 0) {
                                    int pct = (int) (done * 100 / total);
                                    if (pct != lastPct) {
                                        lastPct = pct;
                                        emit("updateProgress", String.valueOf(pct));
                                    }
                                }
                            }
                        } finally {
                            fo.close();
                            in.close();
                            c.disconnect();
                        }
                        if (!hex(md.digest()).equalsIgnoreCase(sha256)) {
                            out.delete();
                            throw new IOException("fichier corrompu (empreinte différente)");
                        }
                        out.setReadable(true, false);
                        emit("updateReady", "true");
                    } catch (Exception e) {
                        out.delete();
                        emit("updateError", JSONObject.quote(String.valueOf(e.getMessage())));
                    }
                }
            }).start();
        }

        @JavascriptInterface
        public void installUpdate() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    File f = updateFile();
                    if (!f.exists()) {
                        emit("updateError", JSONObject.quote("fichier introuvable"));
                        return;
                    }
                    Uri uri = Build.VERSION.SDK_INT >= 24
                            ? Uri.parse("content://" + AudioProvider.AUTHORITY + "/" + AudioProvider.UPDATE_NAME)
                            : Uri.fromFile(f);
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(uri, "application/vnd.android.package-archive");
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    try {
                        startActivity(i);
                    } catch (ActivityNotFoundException e) {
                        emit("updateError", JSONObject.quote("installateur Android introuvable"));
                    }
                }
            });
        }
    }

    // ------------------------------------------------------------ mises à jour

    private static final String[] UPDATE_PREFIXES = {
            "https://raw.githubusercontent.com/XDK-Vito/Parolier/",
            "https://github.com/XDK-Vito/Parolier/",
    };

    static boolean updateUrlAllowed(String url) {
        if (url == null) return false;
        for (String p : UPDATE_PREFIXES) if (url.startsWith(p)) return true;
        return false;
    }

    /** Emplacement de l'APK téléchargée (Android 6 : stockage lisible par l'installateur). */
    File updateFile() {
        if (Build.VERSION.SDK_INT < 24 && getExternalCacheDir() != null) {
            return new File(getExternalCacheDir(), AudioProvider.UPDATE_NAME);
        }
        return new File(getCacheDir(), AudioProvider.UPDATE_NAME);
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("Cache-Control", "no-cache");
        c.setRequestProperty("User-Agent", "Parolier-Android");
        return c;
    }

    private static String hex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x & 0xff));
        return sb.toString();
    }
}
