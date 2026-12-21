package app.quantum.practice;

import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

final class BankClient {
    private final MainActivity activity;
    BankClient(MainActivity activity) { this.activity = activity; }

    void openChat() {
        Intent chat = new Intent(Intent.ACTION_VIEW, Uri.parse("https://chat.deepseek.com/"));
        try { activity.startActivity(chat); }
        catch (android.content.ActivityNotFoundException e) { activity.notice("请手动打开 DeepSeek。"); }
    }

    void confirm(String id, String endpoint, String key, String body, boolean grading) {
        try {
            if (grading && body.getBytes(StandardCharsets.UTF_8).length>4000000) throw new IllegalArgumentException();
            URL url = new URL(endpoint);
            if (!"https".equals(url.getProtocol()) || url.getHost().isEmpty() || url.getUserInfo()!=null)
                throw new IllegalArgumentException();
            new AlertDialog.Builder(activity).setTitle("确认发送到 " + url.getAuthority())
                .setMessage(grading ? "将本问原稿、题目、参考解答、评分点和 API Key 发送到此服务，可能产生费用。" : "将本次请求中的题目、答案、图片及 API Key 发送到此服务，可能产生费用。")
                .setNegativeButton("取消", (d,i) -> reply(id,-1,""))
                .setOnCancelListener(d -> reply(id,-1,""))
                .setPositiveButton("发送", (d,i) -> new Thread(() -> post(id,url,key,body)).start())
                .show();
        } catch (Exception e) { reply(id,0,""); }
    }

    private void post(String id, URL url, String key, String body) {
        HttpsURLConnection conn = null;
        try {
            conn = (HttpsURLConnection)url.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setUseCaches(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(100000);
            conn.setRequestMethod("POST");
            conn.setRequestProperty("Content-Type","application/json");
            conn.setRequestProperty("Authorization","Bearer " + key);
            conn.setDoOutput(true);
            byte[] payload = body.getBytes(StandardCharsets.UTF_8);
            conn.setFixedLengthStreamingMode(payload.length);
            try (OutputStream out = conn.getOutputStream()) { out.write(payload); }
            int status = conn.getResponseCode();
            if (status<200 || status>=300) { reply(id,status,""); return; }
            ByteArrayOutputStream result = new ByteArrayOutputStream();
            try (InputStream in = conn.getInputStream()) {
                byte[] buf = new byte[8192];
                int n;
                while ((n=in.read(buf))!=-1) {
                    if (result.size()+n>2097152) throw new java.io.IOException();
                    result.write(buf,0,n);
                }
            }
            reply(id,status,result.toString("UTF-8"));
        } catch (Exception e) { reply(id,0,""); }
        finally { if (conn!=null) conn.disconnect(); }
    }

    private void reply(String id, int status, String body) {
        activity.runOnUiThread(() -> activity.js("window.marsBankReply(" +
            JSONObject.quote(id) + "," + status + "," + JSONObject.quote(body) + ")"));
    }
}
