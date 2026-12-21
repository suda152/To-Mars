# To Mars · iPad PWA 试用

新版移植和推送请先读 [发布流程](RELEASE.md)。版本参数见 [release.json](release.json)。

## 本机试用

在仓库根目录执行 `node ipad/pwa/build.cjs`，再执行 `node ipad/pwa/serve.cjs`。用本机浏览器打开 http://127.0.0.1:8765/ 。这个地址只能在运行服务的电脑上用。进入「设置 → 软件更新」，确认离线已就绪后可以停止服务、关闭标签，再用同一浏览器打开相同地址测试。请勿使用隐私浏览。

## 在 iPad 上安装

1. 将 dist/To-Mars-PWA 内七个文件（含 Cloudflare Pages 的 _headers）部署到自己控制的、带受信任 HTTPS 证书的独立站点。可用子目录，入口网址末尾保留 / 。只部署压缩包内文件，注意其中含可读的前端程序和内置资源，不要公开发布私有内容。
2. 确保 sw.js 返回 JavaScript 类型，manifest.webmanifest 返回 application/manifest+json。让 index.html 和 sw.js 每次检查更新，避免长时间强缓存。更新时同时替换整套文件。不要让登录页或错误页以 200 状态替代资源。
3. 在 iPad 用 Safari 打开该网址，点分享，选择「添加到主屏幕」。如显示「作为网页 App 打开」，保持开启。回到主屏幕点 To Mars 图标，保持联网，在「设置 → 软件更新」确认离线已就绪。仅解压并点开 HTML 或使用电脑局域网普通 HTTP 地址无法完成离线安装。
4. 首次导入请在主屏幕版操作。浏览器标签和主屏幕应用可能各自保存数据。从安卓版「设置 → 数据备份」导出 JSON 并传到「文件」，在主屏幕版同一入口导入。确认恢复会覆盖已有记录，请先导出旧记录并核对摘要。密钥和自选背景需另设。
5. 进入飞行模式，彻底关闭后重开，检查练习、Apple Pencil 手写、旋转和备份。AI、外部链接和下载新版本需要联网。系统可能清理网站存储，重要手稿请定期导出到「文件」。

## 构建与验证

使用 Node.js、Git 和 tar，从 release.json 指定的提交 单独生成平板页面。需要 Playwright 和对应的 WebKit，以及本机 Chrome 才能运行以下测试。

```sh
node ipad/pwa/build.cjs
node ipad/pwa/test.cjs
node ipad/pwa/test.cjs --chrome
node ipad/pwa/update-test.cjs
```

测试使用临时浏览器上下文，不读取个人记录。更新测试模拟服务端发布新版，验证旧窗口保留、重开激活、缓存隔离和记录保留。
