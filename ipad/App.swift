import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession,
               options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: scene)
        window.rootViewController = StudyController()
        self.window = window
        window.makeKeyAndVisible()
    }
}

final class StudyController: UIViewController, WKUIDelegate, WKNavigationDelegate,
                             WKScriptMessageHandlerWithReply, UIDocumentPickerDelegate {
    private let page = Bundle.main.url(forResource: "index", withExtension: "html")!
    private let web = WKWebView()
    private typealias Reply = (Any?, String?) -> Void
    private var export: (file: URL, reply: Reply)?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        web.uiDelegate = self
        web.navigationDelegate = self
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: safe.topAnchor),
            web.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: safe.trailingAnchor)
        ])
        web.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "mars")
        loadPage()
    }

    // Routes such as #play and #home share the same bundled document.
    private func isStudyPage(_ url: URL?) -> Bool {
        guard let url, url.isFileURL else { return false }
        return url.standardizedFileURL.path == page.standardizedFileURL.path
    }

    private func loadPage() {
        web.loadFileURL(page, allowingReadAccessTo: page)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadPage()
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        if action.targetFrame?.isMainFrame == true && isStudyPage(url) {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
        if let url, url.scheme == "https", url.host == "chat.deepseek.com",
           action.sourceFrame.isMainFrame {
            UIApplication.shared.open(url)
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard frame.isMainFrame, presentedViewController == nil else { completionHandler(false); return }
        let alert = UIAlertController(title: "To Mars", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "取消", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "确认", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, isStudyPage(web.url), presentedViewController == nil,
              let body = message.body as? [String: Any] else { reply(nil, "不可用"); return }
        switch body["action"] as? String {
        case "backup":
            guard export == nil, let text = body["text"] as? String else { reply(nil, "无法导出"); return }
            let file = FileManager.default.temporaryDirectory
                .appendingPathComponent("To-Mars-\(UUID().uuidString).json")
            do {
                try Data(text.utf8).write(to: file, options: [.atomic, .completeFileProtection])
                export = (file, reply)
                let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
                picker.delegate = self
                present(picker, animated: true)
            } catch { reply(nil, "写入失败") }
        case "print":
            let printer = UIPrintInteractionController.shared
            printer.printFormatter = web.viewPrintFormatter()
            let shown = printer.present(from: web.bounds, in: web, animated: true, completionHandler: nil)
            reply(shown, shown ? nil : "打印不可用")
        case "share":
            guard let x = body["x"] as? Double, let y = body["y"] as? Double,
                  let width = body["width"] as? Double, let height = body["height"] as? Double,
                  let viewport = body["viewport"] as? Double, viewport > 0, width > 0, height > 0
            else { reply(nil, "题图无效"); return }
            let scale = web.bounds.width / viewport
            let rect = CGRect(x: x * scale, y: y * scale, width: width * scale, height: height * scale)
            guard web.bounds.contains(rect) else { reply(nil, "题图超出屏幕"); return }
            let config = WKSnapshotConfiguration()
            config.rect = rect
            web.takeSnapshot(with: config) { [weak self] image, _ in
                guard let self, let image, self.presentedViewController == nil else { reply(nil, "截图失败"); return }
                let share = UIActivityViewController(activityItems: [image], applicationActivities: nil)
                share.popoverPresentationController?.sourceView = self.web
                share.popoverPresentationController?.sourceRect = rect
                self.present(share, animated: true)
                reply(true, nil)
            }
        default: reply(nil, "未知操作")
        }
    }

    private func finishExport(_ message: String) {
        guard let pending = export else { return }
        export = nil
        try? FileManager.default.removeItem(at: pending.file)
        pending.reply(message, nil)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        finishExport("已取消导出。")
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        finishExport(urls.isEmpty ? "未保存备份。" : "已导出备份。")
    }
}
