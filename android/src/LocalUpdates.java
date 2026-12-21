package app.quantum.practice;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.provider.Settings;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

// The user selects a dedicated SAF directory. Never request storage-wide access.
final class LocalUpdates {
    private static final int FOLDER = 21, SETTINGS = 22;
    private static final int READ = Intent.FLAG_GRANT_READ_URI_PERMISSION;
    private static final long LIMIT = 256L * 1024 * 1024;
    private final MainActivity activity;
    private final SharedPreferences preferences;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private Candidate available, downloaded, pending;
    private int generation;
    private boolean installing, scanning;

    LocalUpdates(MainActivity activity) {
        this.activity = activity;
        preferences = activity.getSharedPreferences("updates", Activity.MODE_PRIVATE);
        worker.execute(() -> ExchangeProvider.expire(activity));
    }

    void choose() {
        Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
            .addFlags(READ | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION |
                Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        try {
            activity.startActivityForResult(pick, FOLDER);
        } catch (RuntimeException e) {
            notifyPage("无法选择目录，请在文件管理器中打开新版 APK。");
        }
    }

    private void saveFolder(Uri uri) {
        ContentResolver resolver = activity.getContentResolver();
        String old = preferences.getString("folder", null);
        try {
            if (!DocumentsContract.isTreeUri(uri)) throw new IllegalArgumentException();
            resolver.takePersistableUriPermission(uri, READ);
            preferences.edit().putString("folder", uri.toString()).apply();
        } catch (RuntimeException e) {
            notifyPage("无法保留读取权限，请选择本机的普通子文件夹。");
            return;
        }
        if (old != null && !old.equals(uri.toString())) {
            try { resolver.releasePersistableUriPermission(Uri.parse(old), READ); }
            catch (RuntimeException ignored) { /* The old provider can be offline. */ }
        }
        generation++;
        scanning = false;
        discard();
        check(true);
    }

    void result(int request, int code, Intent data) {
        if (request == FOLDER) {
            if (code == Activity.RESULT_OK && data != null && data.getData() != null)
                saveFolder(data.getData());
            else notifyPage("未更改更新目录");
        } else if (request == SETTINGS && installing) {
            installing = false;
            Candidate target = pending;
            pending = null;
            if (canInstall()) requestInstall(target);
            else notifyPage("未获得安装权限。你仍可在文件管理器中手动打开 APK。");
        }
    }

    private static final class Candidate {
        final File file;
        final long code;
        final String label;
        Candidate(File file, PackageInfo info) {
            this.file = file;
            code = version(info);
            label = info.versionName == null || info.versionName.isEmpty()
                ? Long.toString(code) : info.versionName;
        }
    }

    @SuppressWarnings("deprecation")
    private static long version(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }

    @SuppressWarnings("deprecation")
    private static Signature[] signers(PackageInfo info) {
        if (Build.VERSION.SDK_INT < 28) return info.signatures;
        return info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners();
    }

    // Copy first. The validated package is the exact private file handed to Android.
    private File copy(Uri uri) throws IOException {
        File file = ExchangeProvider.create(activity, ".apk");
        try (InputStream in = activity.getContentResolver().openInputStream(uri);
             FileOutputStream out = new FileOutputStream(file)) {
            if (in == null) throw new IOException();
            byte[] buffer = new byte[64 * 1024];
            long count = 0;
            for (int n; (n = in.read(buffer)) != -1; ) {
                if ((count += n) > LIMIT || Thread.currentThread().isInterrupted())
                    throw new IOException();
                out.write(buffer, 0, n);
            }
            return file;
        } catch (IOException | RuntimeException e) {
            file.delete();
            throw e;
        }
    }

    @SuppressWarnings("deprecation")
    private Candidate find(Uri tree) throws PackageManager.NameNotFoundException, IOException {
        PackageManager pm = activity.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28
            ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo self = pm.getPackageInfo(activity.getPackageName(), flags);
        Signature[] expected = signers(self);
        if (expected == null || expected.length == 0) throw new IOException();
        String id = DocumentsContract.getTreeDocumentId(tree);
        Uri children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, id);
        String[] columns = {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_SIZE};
        Candidate best = null;
        boolean failed = false;
        try (Cursor cursor = activity.getContentResolver().query(children, columns, null, null, null)) {
            if (cursor == null) throw new IOException();
            while (cursor.moveToNext() && !Thread.currentThread().isInterrupted()) {
                String name = cursor.getString(1);
                if (name == null || !name.toLowerCase(Locale.ROOT).endsWith(".apk")) continue;
                if (cursor.getLong(2) > LIMIT) { failed = true; continue; }
                File file = null;
                try {
                    file = copy(DocumentsContract.buildDocumentUriUsingTree(tree, cursor.getString(0)));
                    PackageInfo info = pm.getPackageArchiveInfo(file.getPath(), flags);
                    if (info == null || !self.packageName.equals(info.packageName)
                            || version(info) <= (best == null ? version(self) : best.code)
                            || info.applicationInfo == null || info.applicationInfo.minSdkVersion > Build.VERSION.SDK_INT
                            || !Arrays.equals(expected, signers(info))) continue;
                    if (best != null) best.file.delete();
                    best = new Candidate(file, info);
                } catch (RuntimeException | IOException e) {
                    failed = true;
                } finally {
                    if (file != null && (best == null || best.file != file)) file.delete();
                }
            }
        } catch (RuntimeException | IOException e) {
            if (best != null) best.file.delete();
            throw e;
        }
        if (failed && best == null) throw new IOException();
        return best;
    }

    private void discard() {
        if (available != null) available.file.delete();
        available = null;
    }

    private ReleaseFeed release;
    private boolean busy, closed;
    private long nextCheck;
    private final android.os.Handler timer = new android.os.Handler(android.os.Looper.getMainLooper());
    private final Runnable poll = () -> online(false);

    void refresh() {
        check(false);
        online(false);
    }

    void pause() { timer.removeCallbacks(poll); }

    void online(boolean manual) {
        pause();
        timer.postDelayed(poll, 30 * 60_000L);
        if (closed || busy || installing || (!manual && android.os.SystemClock.elapsedRealtime() < nextCheck)) return;
        busy = true;
        report("正在检查更新…");
        worker.execute(() -> {
            try {
                ReleaseFeed latest = ReleaseFeed.latest();
                PackageInfo self = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
                boolean newer = latest.code > version(self);
                activity.runOnUiThread(() -> {
                    if (closed) return;
                    busy = false;
                    nextCheck = android.os.SystemClock.elapsedRealtime() + 5 * 60_000L;
                    release = newer ? latest : null;
                    report(newer ? "发现可用更新" : "已是最新版本");
                });
            } catch (Exception e) {
                activity.runOnUiThread(() -> {
                    busy = false;
                    report("无法连接 GitHub，请稍后重试或使用本地更新。");
                });
            }
        });
    }

    private void report(String status) {
        if (!closed) activity.js("window.marsOnline&&window.marsOnline({version:" +
            JSONObject.quote(release == null ? "" : release.version) + ",busy:" + busy +
            ",size:" + (release == null ? 0 : release.size) + ",message:" + JSONObject.quote(status) + "})");
    }

    @SuppressWarnings("deprecation")
    private Candidate verifiedDownload(ReleaseFeed feed) throws Exception {
        File file = ExchangeProvider.create(activity, ".apk");
        try {
            feed.download(file);
            PackageManager pm = activity.getPackageManager();
            int flags = Build.VERSION.SDK_INT >= 28
                ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
            PackageInfo self = pm.getPackageInfo(activity.getPackageName(), flags);
            PackageInfo apk = pm.getPackageArchiveInfo(file.getPath(), flags);
            Signature[] expected = signers(self);
            if (apk == null || !self.packageName.equals(apk.packageName) || version(apk) <= version(self)
                    || version(apk) != feed.code || !feed.version.equals(apk.versionName)
                    || apk.applicationInfo == null || apk.applicationInfo.minSdkVersion > Build.VERSION.SDK_INT
                    || expected == null || expected.length == 0 || !Arrays.equals(expected, signers(apk)))
                throw new IOException();
            return new Candidate(file, apk);
        } catch (Exception e) {
            file.delete();
            throw e;
        }
    }

    void download() {
        if (busy || installing || release == null) return;
        ReleaseFeed feed = release;
        if (downloaded != null && downloaded.code == feed.code && downloaded.file.isFile()) {
            requestInstall(downloaded);
            return;
        }
        busy = true;
        report("正在下载并校验安装包…");
        worker.execute(() -> {
            try {
                Candidate result = verifiedDownload(feed);
                activity.runOnUiThread(() -> {
                    if (closed) { result.file.delete(); return; }
                    busy = false;
                    if (downloaded != null) downloaded.file.delete();
                    downloaded = result;
                    report("安装包已校验，请按系统提示确认安装。");
                    requestInstall(downloaded);
                });
            } catch (Exception e) {
                activity.runOnUiThread(() -> {
                    busy = false;
                    report("下载或校验失败，未安装。请检查网络后重试。");
                });
            }
        });
    }

    void check(boolean manual) {
        String folder = preferences.getString("folder", null);
        if (folder == null || scanning || installing) {
            notifyPage(!manual ? "" : folder == null ? "请先选择更新目录" : "正在检查本地更新");
            return;
        }
        int token = ++generation;
        scanning = true;
        worker.execute(() -> {
            Candidate result = null;
            String status = "";
            try {
                result = find(Uri.parse(folder));
                if (manual) status = result == null ? "目录中没有可用的新版 APK" : "发现新版 To Mars";
            } catch (Exception e) {
                if (manual) status = "无法读取更新目录或安装包，请重新选择本机目录。";
            }
            final Candidate next = result;
            final String message = status;
            activity.runOnUiThread(() -> {
                if (generation != token) {
                    if (next != null) next.file.delete();
                    return;
                }
                scanning = false;
                discard();
                available = next;
                notifyPage(message);
            });
        });
    }

    private void notifyPage(String message) {
        activity.js("window.marsUpdate&&window.marsUpdate({version:" +
            JSONObject.quote(available == null ? "" : available.label) + ",folder:" +
            preferences.contains("folder") + ",message:" + JSONObject.quote(message) + "})");
    }

    private boolean canInstall() {
        try { return activity.getPackageManager().canRequestPackageInstalls(); }
        catch (RuntimeException e) { return false; }
    }

    void install() {
        if (installing || busy) return;
        if (scanning) { notifyPage("正在重新检查，请稍后再试。"); return; }
        if (available == null || !available.file.isFile()) {
            discard();
            notifyPage("请重新检查更新目录。");
            return;
        }
        requestInstall(available);
    }

    private void requestInstall(Candidate target) {
        if (target == null || !target.file.isFile() || installing) return;
        if (!canInstall()) {
            new AlertDialog.Builder(activity).setTitle("允许安装更新")
                .setMessage("请在系统设置中允许 To Mars 请求安装应用，然后返回并确认更新。也可以直接在文件管理器中打开 APK。")
                .setNegativeButton("取消", null)
                .setPositiveButton("打开设置", (dialog, which) -> {
                    try {
                        pending = target;
                        installing = true;
                        activity.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + activity.getPackageName())), SETTINGS);
                    } catch (RuntimeException e) {
                        pending = null;
                        installing = false;
                        notifyPage("系统不支持此操作，请在文件管理器中安装。");
                    }
                }).show();
            return;
        }
        Uri uri = ExchangeProvider.uri(target.file);
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, ExchangeProvider.APK_TYPE).addFlags(READ);
            intent.setClipData(ClipData.newRawUri("To Mars", uri));
            activity.startActivity(intent);
            // The installer may still be reading this file after onResume. Let expire() remove it.
            if (target == available) {
                available = null;
                notifyPage("");
            } else {
                downloaded = null;
                report("已打开系统安装器，取消后可重新下载。");
            }
        } catch (RuntimeException e) {
            notifyPage("无法启动系统安装器，请在文件管理器中打开 APK。");
        }
    }

    void close() {
        closed = true;
        pause();
        generation++;
        worker.shutdownNow();
        if (downloaded != null) downloaded.file.delete();
        discard();
    }
}
