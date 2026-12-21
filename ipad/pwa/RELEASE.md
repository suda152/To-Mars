# 安卓新版移植到 iPad PWA 并推送

发布会话可直接使用这条任务指令。

> 先读 agent.md、HANDOFF.md 和 ipad/pwa/RELEASE.md。以本次已发布安卓版本对应的提交为基线，跳过工作区正在修改的文件。按流程移植 iPad PWA，打包，在本次授权范围内更新现有 Cloudflare Pages 生产项目 to-mars-practice。核对线上资源、新旧客户端升级及离线恢复，记录版本、证据、未验证项和回滚部署。不要更新原生 iPad 工程或重新发布 APK。

## 1. 锁定版本

- 从项目根目录执行 `git status -sb` 和 `git log -5 --oneline`。如遇 Windows 所有权提示，按 HANDOFF.md 使用单次 safe.directory 参数。核实发布提交的 android/AndroidManifest.xml、modules/updates.js 和安卓发布记录一致。用 `git rev-parse <提交>` 取完整哈希。
- 更新 ipad/pwa/release.json。baseline 填完整提交，version 跟安卓三段版本，build 每次 PWA 发布单独递增，notes 写给使用者看的实际变化。仅修 PWA 时保持安卓版本和基线。不要用工作区预览包。
- 对照前后基线检查 build-offline.cjs 的新依赖、导航、设置文案、存储结构和原生接口。build.cjs 只提取已提交的共享文件，在临时目录生成平板页面。若资源目录或更新面板变化，调整提取清单和接入位置。单独验证新增功能，涉及数据迁移时用旧版备份副本测试。API 走网页 HTTPS 和跨域限制，APK 安装、安卓桥接能力不能直接沿用。

## 2. 构建和验收

在 Windows PowerShell 7 的仓库根目录运行以下命令。需要 Git、tar、Node.js、Chrome、Playwright 和对应 WebKit。脚本优先沿用本机测试依赖。

```powershell
pwsh -NoProfile -File ./ipad/pwa/package.ps1 -SkipTests
```

发布会话使用 -SkipTests，仅构建、打包。开发会话可省略该参数运行回归。脚本生成 dist/To-Mars-Pages-版本-pwa构建号-时间.zip，输出 SHA-256。任何步骤失败先修复再重跑。只使用本轮成功输出，旧的固定文件名 ZIP 不会同步更新。

- 离线测试涵盖关停服务器后新窗口启动、恢复作答、横竖屏和分屏、导出备份。升级测试模拟新 worker，检查红点、说明、稍后更新、练习状态保护、其他窗口拦截、确认刷新与缓存隔离。
- 从前一版真实站点另做一次升级验证。保留旧窗口并记录测试数据，发布后检查提示，再对比练习、笔迹和收藏。初次从旧界面过渡时需要联网检查后关闭全部窗口再打开。新按钮从升级完成后开始可用。
- 若有 iPad 真机，复测 Safari 添加到主屏幕、飞行模式重开、Apple Pencil 和文件导入导出。未测项如实记录。

## 3. 推送现有站点

1. 确认本次有生产发布授权。在 Cloudflare 的 Workers & Pages 进入已有项目 **to-mars-practice**，记录原生产部署 ID 和网址。选择 Create deployment 和 Production，保持 https://to-mars-practice.pages.dev/ 不变。更换域名会使原有本地记录无法直接读取。
2. 只上传本轮 ZIP。根目录应有 index.html、sw.js、manifest.webmanifest、三张 orbit PNG 和 _headers。不得上传仓库、整个 dist、APK、密钥或个人备份。站点可公开访问，noindex 不提供访问控制。
3. 确认七项均上传成功再部署。首页使用根地址，Pages 会重定向 /index.html。检查生产根路径、sw.js、清单和图标的状态码、类型及解压后内容与本地一致。_headers 按响应头验证。用新浏览器上下文检查设置中的版本、PWA 构建号和离线就绪提示，再完成旧窗口升级验证。
4. 失败时暂停推广，在 Deployments 选择上一个可用生产部署执行 Rollback，复验根地址和离线更新。已安装设备须联网重新检查，网页回滚不会撤销本机数据迁移。不要清空用户存储。
5. 将安卓提交、PWA 版本与构建号、ZIP 路径和哈希、部署 ID、测试、回滚点与未测项写入 HANDOFF.md。若文件由其他会话编辑，先跳过并在回执中标注待补。只提交本任务源文件，dist 和 tmp 不入库。
