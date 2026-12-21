# To Mars · iPad

适用于 iPadOS 17 及以上。包含 Swift 原生外壳、XcodeGen 配置和内嵌离线网页。此包用于生成 Xcode 工程，不能直接安装到 iPad。

## 在 Mac 上构建

装好 Xcode、iPad 模拟器及 XcodeGen 后，在解压得到的 project.yml 所在目录执行以下命令。

```sh
xcodegen generate
xcodebuild -project ToMars.xcodeproj -scheme ToMars -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
open ToMars.xcodeproj
```

在 Xcode 选 iPad 模拟器并运行。安装到真机时，在 Signing & Capabilities 选择自己的开发团队，按需替换示例 Bundle ID。以后升级请保持签名团队和 Bundle ID 一致。发行前还需配置正式应用图标与签名。

## 迁移记录

在安卓的「设置 → 数据备份」导出 JSON，保留原件，将副本传到 iPad 的「文件」。在 iPad 同一入口选择「导入数据」，核对科目、练习和原稿数量后再确认。恢复会覆盖 iPad 当前学习记录，请先备份。API 配置、密钥和自选背景需单独设置。

## 真机检查

- 断网冷启动，导入混合题库并练习，检查分屏、旋转、软键盘与 Apple Pencil 落笔和撤销。保存后退出并重开。
- 从「文件」导入安卓备份，核对收藏、错题和手稿。分别取消和完成导出，确认导出的 JSON 可重新导入。
- 检查相机、照片、题图系统分享及试卷打印预览。题图应仅包含题干和选项，确认弹窗后再决定是否对外分享。
- AI 沿用网页 HTTPS 请求，接口需允许跨域。没有移植安卓 APK 在线更新和原生网络代理。

## 从源码重新生成

在仓库根目录运行 `node ipad/build.cjs`，输出在 dist/To-Mars-iPad。脚本仅从当前 HEAD 提交提取共享资源，不读取未提交的功能改动。切换基线需同步核对 build.cjs 的接入位置、测试样本和 project.yml 版本。

安装 Node.js、Playwright 和对应的 WebKit 后执行 `node ipad/test.cjs`。加 `--chrome` 可用本机 Chrome 复测。测试模拟系统消息接收端，使用示例题库，无需真实账号或学习记录。
