package app.quantum.practice;

import android.app.Activity;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    // One stable local origin for DOM storage. Network loads remain blocked inside WebView.
    private static final String PAGE = "https://appassets.androidplatform.net/index.html";
    private WebView browser;
    private LocalUpdates updates;
    private QuestionMedia media;
    private boolean ready;

    private static boolean isPage(String url) {
        return PAGE.equals(url) || (url != null && url.startsWith(PAGE + "#"));
    }

    boolean trusted() {
        return !isFinishing() && !isDestroyed() && ready && isPage(browser.getUrl());
    }

    void js(String script) {
        if (trusted()) browser.evaluateJavascript(script, null);
    }

    void notice(String message) {
        js("window.marsNotice&&window.marsNotice(" + JSONObject.quote(message) + ")");
    }

    private final BankClient banks = new BankClient(this);
    private static final int BACKUP_FILE = 517;
    private String pendingBackup;
    private void backupResult(String message) {
        js("window.marsBackupResult&&window.marsBackupResult("+JSONObject.quote(message)+")");
    }
    public final class Bridge {
        @JavascriptInterface public void saveBackup(String json) {
            dispatch(() -> {
                pendingBackup = json;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                        .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
                        .putExtra(Intent.EXTRA_TITLE,"To-Mars-"+System.currentTimeMillis()+".json"), BACKUP_FILE);
                } catch (Exception e) {
                    pendingBackup = null;
                    backupResult("无法打开系统文件选择器。");
                }
            });
        }
        private void dispatch(Runnable action) {
            runOnUiThread(() -> { if (trusted()) action.run(); });
        }
        @JavascriptInterface public void openBankChat() { dispatch(banks::openChat); }
        @JavascriptInterface public void classifyBank(String id, String endpoint, String key, String body) {
            dispatch(() -> banks.confirm(id,endpoint,key,body,false));
        }
        @JavascriptInterface public void gradePaper(String id, String endpoint, String key, String body) {
            dispatch(() -> banks.confirm(id,endpoint,key,body,true));
        }
        @JavascriptInterface public void printPaper() {
            dispatch(() -> {
                android.print.PrintManager manager = (android.print.PrintManager)getSystemService(PRINT_SERVICE);
                if (manager != null) manager.print("To Mars 批改试卷",browser.createPrintDocumentAdapter("批改试卷"),null);
                else notice("当前设备不支持打印");
            });
        }
        @JavascriptInterface public void checkOnline() { dispatch(() -> updates.online(true)); }
        @JavascriptInterface public void downloadUpdate() { dispatch(() -> updates.download()); }
        @JavascriptInterface public void chooseFolder() { dispatch(() -> updates.choose()); }
        @JavascriptInterface public void checkUpdates() { dispatch(() -> updates.check(true)); }
        @JavascriptInterface public void installUpdate() { dispatch(() -> updates.install()); }
        @JavascriptInterface public void ask(double x, double y, double w, double h, double viewportWidth) {
            dispatch(() -> media.capture(browser, x, y, w, h, viewportWidth));
        }
    }

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        updates = new LocalUpdates(this);
        media = new QuestionMedia(this);
        browser = new WebView(this);
        browser.setBackgroundColor(0xffe5e5dc);
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setTextZoom(Math.round(getResources().getConfiguration().fontScale * 100));
        browser.setWebChromeClient(media);
        browser.addJavascriptInterface(new Bridge(), "MarsAndroid");
        browser.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView view, String url) {
                if (isPage(url) && !ready) {
                    ready = true;
                    updates.refresh();
                }
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !isPage(req.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                if (req.isForMainFrame() && isPage(req.getUrl().toString())) {
                    try {
                        // addJavascriptInterface is frame-wide. Do not permit embedded documents.
                        return new WebResourceResponse("text/html", "UTF-8", 200, "OK",
                            Collections.singletonMap("Content-Security-Policy",
                                "frame-src 'none'; object-src 'none'; base-uri 'none'"),
                            getAssets().open("index.html"));
                    } catch (IOException ignored) {
                        return new WebResourceResponse("text/plain", "UTF-8",
                            new ByteArrayInputStream("题库读取失败，请重新安装应用。".getBytes(java.nio.charset.StandardCharsets.UTF_8)));
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
            }
        });
        setContentView(browser);
        String last = saved == null ? null : saved.getString("route");
        browser.loadUrl(isPage(last) ? last : PAGE);
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::navigateBack);
        }
    }

    private void navigateBack() {
        browser.evaluateJavascript(
            "(function(){if(typeof Choices!=='undefined'&&Choices.close(true))return true;var p=document.querySelector('dialog[open]');" +
            "if(p){p.close();return true;}return !!(window.marsBack&&window.marsBack());})()", closed -> {
                if (isFinishing() || isDestroyed() || "true".equals(closed)) return;
                String url = browser.getUrl();
                if (url == null || PAGE.equals(url) || (PAGE + "#home").equals(url)) {
                    moveTaskToBack(true);
                } else if (browser.canGoBack()) {
                    browser.goBack();
                } else {
                    browser.loadUrl(PAGE + "#home");
                }
            });
    }

    @Override public void onBackPressed() { navigateBack(); }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == BACKUP_FILE) {
            String text = pendingBackup;
            pendingBackup = null;
            if (result != RESULT_OK || data == null || data.getData() == null || text == null) {
                backupResult("未保存备份。");
                return;
            }
            new Thread(() -> {
                try (java.io.OutputStream out = getContentResolver().openOutputStream(data.getData(),"wt")) {
                    out.write(text.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                } catch (Exception e) {
                    runOnUiThread(() -> backupResult("写入失败，请检查可用空间。"));
                    return;
                }
                runOnUiThread(() -> backupResult("已保存备份。"));
            }).start();
            return;
        }
        media.result(request, result, data);
        updates.result(request, result, data);
    }
    @Override protected void onSaveInstanceState(Bundle out) {
        out.putString("route", browser.getUrl());
        super.onSaveInstanceState(out);
    }
    @Override protected void onPause() {
        updates.pause();
        browser.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        browser.onResume();
        if (trusted()) updates.refresh();
    }
    @Override protected void onDestroy() {
        ready = false;
        updates.close();
        media.close();
        browser.removeJavascriptInterface("MarsAndroid");
        if (browser.getParent() instanceof android.view.ViewGroup) {
            ((android.view.ViewGroup) browser.getParent()).removeView(browser);
        }
        browser.destroy();
        super.onDestroy();
    }
}
