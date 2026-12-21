package app.quantum.practice;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ClipData;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.view.PixelCopy;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class QuestionMedia extends WebChromeClient {
    private static final int OPEN = 10, CAMERA = 11;
    private static final int READ = Intent.FLAG_GRANT_READ_URI_PERMISSION;
    private static final int WRITE = Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private final MainActivity activity;
    private final ExecutorService encoder = Executors.newSingleThreadExecutor();
    private ValueCallback<Uri[]> callback;
    private File photo;
    private boolean capturing;

    QuestionMedia(MainActivity activity) { this.activity = activity; }

    @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result, FileChooserParams params) {
        if (!activity.trusted()) return false;
        finish(null);
        callback = result;
        boolean image = false;
        for (String type : params.getAcceptTypes()) {
            if (type.startsWith("image/")) image = true;
        }
        if (!image) {
            pick("*/*"); // JSON files may be reported as text/plain by document providers.
        } else if (params.isCaptureEnabled()) {
            camera();
        } else {
            new AlertDialog.Builder(activity).setTitle("添加照片")
                .setItems(new String[] {"拍照", "选择图片"}, (d, i) -> {
                    if (i == 0) camera(); else pick("image/*");
                }).setOnCancelListener(d -> finish(null)).show();
        }
        return true;
    }

    private void pick(String mime) {
        try {
            activity.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType(mime)
                .putExtra(Intent.EXTRA_LOCAL_ONLY, true).addFlags(READ), OPEN);
        } catch (RuntimeException e) {
            finish(null);
            activity.notice("没有可用的文件选择器");
        }
    }

    private void camera() {
        try {
            photo = ExchangeProvider.create(activity, ".jpg");
            Uri uri = ExchangeProvider.uri(photo);
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                .putExtra(MediaStore.EXTRA_OUTPUT, uri).addFlags(READ | WRITE);
            intent.setClipData(ClipData.newRawUri("photo", uri));
            activity.startActivityForResult(intent, CAMERA);
        } catch (IOException | RuntimeException e) {
            if (photo != null) photo.delete();
            photo = null;
            activity.notice("相机不可用，请从文件中选择图片。");
            pick("image/*");
        }
    }

    private void finish(Uri uri) {
        ValueCallback<Uri[]> cb = callback;
        callback = null;
        if (cb != null) cb.onReceiveValue(uri == null ? null : new Uri[] {uri});
    }

    void result(int request, int code, Intent data) {
        if (request == CAMERA && photo != null) {
            Uri uri = ExchangeProvider.uri(photo);
            activity.revokeUriPermission(uri, READ | WRITE);
            boolean ok = code == Activity.RESULT_OK && photo.length() > 0;
            if (!ok) photo.delete();
            photo = null;
            finish(ok ? uri : null);
        } else if (request == OPEN) {
            Uri uri = code == Activity.RESULT_OK && data != null ? data.getData() : null;
            // Never hand back arbitrary file paths or our own private provider from another app.
            if (uri != null && (!"content".equals(uri.getScheme()) ||
                (activity.getPackageName() + ".exchange").equals(uri.getAuthority()))) uri = null;
            finish(uri);
        }
    }

    private void done() {
        capturing = false;
        activity.js("window.marsScreenshotDone&&window.marsScreenshotDone()");
    }

    // The page fits the full question in a preview, passing visual-viewport coordinates.
    void capture(WebView view, double x, double y, double w, double h, double viewportWidth) {
        if (capturing) return;
        capturing = true;
        int originalWidth = view.getWidth(), originalHeight = view.getHeight();
        double factor = originalWidth / viewportWidth;
        Rect source = new Rect((int)Math.ceil(x * factor), (int)Math.ceil(y * factor),
            (int)Math.floor((x + w) * factor), (int)Math.floor((y + h) * factor));
        if (!(viewportWidth > 0 && w > 0 && h > 0) || source.left < -2 || source.top < -2 ||
            source.right > view.getWidth() + 2 || source.bottom > view.getHeight() + 2 ||
            !source.intersect(0, 0, view.getWidth(), view.getHeight()) || source.isEmpty()) {
            activity.notice("题目超出截图区域，请恢复页面缩放后重试。");
            done();
            return;
        }
        double scale = Math.min(1, 2400.0 / Math.max(source.width(), source.height()));
        int[] offset = new int[2];
        view.getLocationInWindow(offset);
        source.offset(offset[0], offset[1]);
        try {
            Bitmap bitmap = Bitmap.createBitmap(Math.max(1, (int)(source.width() * scale)),
                Math.max(1, (int)(source.height() * scale)), Bitmap.Config.ARGB_8888);
            PixelCopy.request(activity.getWindow(), source, bitmap, status -> {
                if (!activity.trusted() || !activity.hasWindowFocus() ||
                        view.getWidth() != originalWidth || view.getHeight() != originalHeight) {
                    bitmap.recycle();
                    activity.notice("页面已变化，请重新截图。");
                    done();
                    return;
                }
                if (status != PixelCopy.SUCCESS) {
                    bitmap.recycle();
                    activity.notice("截图失败，请重试。");
                    done();
                    return;
                }
                encoder.execute(() -> encode(bitmap));
            }, new Handler(Looper.getMainLooper()));
        } catch (RuntimeException | OutOfMemoryError e) {
            activity.notice("截图失败，请关闭其他程序后重试。");
            done();
        }
    }

    private void encode(Bitmap bitmap) {
        try {
            File file = ExchangeProvider.create(activity, ".png");
            try (FileOutputStream out = new FileOutputStream(file)) {
                if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, out)) throw new IOException();
            }
            activity.runOnUiThread(() -> {
                done();
                if (activity.trusted() && activity.hasWindowFocus()) share(ExchangeProvider.uri(file));
                else file.delete();
            });
        } catch (IOException | RuntimeException e) {
            activity.runOnUiThread(() -> { done(); activity.notice("无法保存截图"); });
        } finally {
            bitmap.recycle();
        }
    }

    private void share(Uri uri) {
        Intent intent = new Intent(Intent.ACTION_SEND).setType("image/png")
            .putExtra(Intent.EXTRA_STREAM, uri).addFlags(READ);
        intent.setClipData(ClipData.newRawUri("question", uri));
        try {
            activity.startActivity(intent.setPackage("com.deepseek.chat"));
        } catch (RuntimeException unavailable) {
            try {
                activity.notice("DeepSeek 未安装或不接受图片，请选择其他应用。");
                activity.startActivity(Intent.createChooser(intent.setPackage(null), "分享题目截图"));
            } catch (RuntimeException e) {
                activity.notice("无可用的图片分享应用。");
            }
        }
    }

    void close() {
        finish(null);
        encoder.shutdown();
    }
}
