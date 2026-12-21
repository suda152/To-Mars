package app.quantum.practice;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.security.MessageDigest;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

// Only release metadata and an explicitly requested APK travel over the network.
final class ReleaseFeed {
    private static final String BASE = "https://github.com/suda152/To-Mars/releases/";
    final int code;
    final String version, hash;
    final long size;

    private ReleaseFeed(JSONObject data) throws Exception {
        code = data.getInt("versionCode");
        version = data.getString("version");
        hash = data.getString("sha256");
        size = data.getLong("size");
        if (code < 1 || !version.matches("[0-9]{1,5}([.][0-9]{1,5}){2,3}") ||
                !hash.matches("[0-9a-f]{64}") || size < 1 || size > 256L * 1024 * 1024)
            throw new IOException();
    }

    static ReleaseFeed latest() throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        fetch("latest/download/version.json", out, 8192, null);
        return new ReleaseFeed(new JSONObject(out.toString("UTF-8")));
    }

    void download(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (FileOutputStream out = new FileOutputStream(file)) {
            fetch("download/v" + version + "/To-Mars-" + version + ".apk", out, size, digest);
        }
        if (file.length() != size) throw new IOException();
        byte[] actual = digest.digest();
        for (int i = 0; i < actual.length; i++)
            if ((actual[i] & 255) != Integer.parseInt(hash.substring(i*2, i*2+2), 16))
                throw new IOException();
    }

    private static void fetch(String path, OutputStream out, long limit, MessageDigest digest) throws Exception {
        URL url = new URL(BASE + path);
        for (int hop = 0; hop < 5; hop++) {
            if (!"https".equals(url.getProtocol()) || !("github.com".equals(url.getHost()) ||
                    url.getHost().endsWith(".githubusercontent.com"))) throw new IOException();
            HttpsURLConnection connection = (HttpsURLConnection)url.openConnection();
            try {
                connection.setInstanceFollowRedirects(false);
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(20000);
                connection.setUseCaches(false);
                connection.setRequestProperty("User-Agent", "To-Mars-Android");
                int status = connection.getResponseCode();
                if (status >= 300 && status < 400) {
                    url = new URL(url, connection.getHeaderField("Location"));
                    continue;
                }
                if (status != 200) throw new IOException();
                try (InputStream in = connection.getInputStream()) {
                    byte[] buffer = new byte[32768];
                    long total = 0;
                    for (int n; (n = in.read(buffer)) != -1;) {
                        if ((total += n) > limit || Thread.currentThread().isInterrupted()) throw new IOException();
                        if (digest != null) digest.update(buffer, 0, n);
                        out.write(buffer, 0, n);
                    }
                }
                return;
            } finally {
                connection.disconnect();
            }
        }
        throw new IOException();
    }
}
