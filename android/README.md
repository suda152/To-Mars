# To Mars 安卓版

把项目根目录的「To Mars.apk」传到平板，在文件管理器中点开安装。应用最低系统版本为 Android 8.0，建议使用已更新的 Android 系统 WebView。应用无需启动电脑端服务。

## 使用

- 在主页按知识点选题。右上角设置中切换日间或深色主题。错题收录错题，收藏保存收藏，学习记录记录练习。
- 设置 → 导航栏位置可选「侧边」或「叠放」，选择保存在本机。侧边模式常驻左侧，宽度不超过 840 或高度不超过 480 CSS 像素时移到底部。叠放模式为默认布局，点击左上角菜单依次展开，再次点击收起。练习页面从右侧滑入。
- 在题面或航线上左右滑动换题，未提交的选择会保留。点航线上的四个节点可跳到各段首题。两列答题卡可上下滑动选题。
- 返回键先关闭弹窗，再退出批注或沉浸模式，随后返回上一级。主页可继续本轮练习。
- 练习记录保存在应用私有空间，与电脑版相互独立。卸载或清除应用数据会删除本机记录。更新时保留应用并覆盖安装。

## 安卓专属能力

从设置的「本地更新」选择专用文件夹。应用通过系统文档选择器获得该目录的读取权限，检查顶层不超过 256 MiB 的 APK，缓存并核对包名、版本、签名和最低系统要求，再由系统安装器确认。声明 REQUEST_INSTALL_PACKAGES 和 INTERNET，WebView 保持禁止网络加载。原生更新从公开仓库 suda152/To-Mars 的 releases/latest/download/version.json 读取 version、versionCode、size（字节）、sha256（小写十六进制）。下载对应 v<版本> 发行版的 To-Mars-<版本>.apk，校验大小、哈希及本地更新的全部条件后再请求安装。发布时先在草稿中上传两项附件并核对，再发布为 latest。

拍照交给系统相机。公式 OCR 在本机 WebView 内运行，建议更新系统 WebView。提问时对预览中的题目区域截图，用户点击分享后通过临时内容 URI 将图片交给 DeepSeek 或系统分享面板。旧临时文件在后续启动时清理。详见[使用说明](../README.md)。

## 构建

安装 Node.js、JDK 17、Android SDK Platform 34、Build Tools 34.0.0。可通过环境变量 JAVA_HOME 和 ANDROID_HOME 指定路径。在项目根目录运行 `node android/build.cjs`。

脚本打包本地题库、样式和 KaTeX 字体，编译 Android Activity，生成、签名并校验 APK。构建中间文件在 `android/build/`。第一次构建会在 `android/.signing/` 生成本项目专用签名密钥和密码，请将整个目录私下安全备份，勿随 APK 一起分发。后续更新沿用此密钥并递增 AndroidManifest.xml 的 versionCode。
