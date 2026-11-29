import AppKit
import PDFKit
import WebKit

final class EditorResource: NSObject, WKURLSchemeHandler {
    let data: Data?
    init(data: Data?) { self.data = data }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.absoluteString == "keychain-studio://editor/index.html", let data else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        task.didReceive(URLResponse(url: url, mimeType: "text/html", expectedContentLength: data.count, textEncodingName: "utf-8"))
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class StudioApp: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKDownloadDelegate {
    var window: NSWindow!
    var web: WKWebView!
    var editorNavigation: WKNavigation?
    private let editorURL = URL(string: "keychain-studio://editor/index.html")!
    private lazy var page = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web")
    private var attempt = 0
    private var ready = false
    private var lastFailure = ""
    private let smokeTest = CommandLine.arguments.contains("--smoke-test")
    private let projectURL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("Keychain Studio/autosave.json")

    func applicationDidFinishLaunching(_ notification: Notification) {
        createMenu()
        window = NSWindow(contentRect: NSRect(x: 0,y: 0,width: 1320,height: 875), styleMask: [.titled,.closable,.miniaturizable,.resizable], backing: .buffered, defer: false)
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
        window.title = "3D Keychain Studio \(version)"
        window.minSize = NSSize(width: 490,height: 560)
        window.center()
        showStatus("Uruchamianie edytora…")
        if !smokeTest {
            window.makeKeyAndOrderFront(nil)
            NSApp.activate(ignoringOtherApps: true)
        }
        startEditor()
    }

    private func startEditor() {
        guard let page, let data = try? Data(contentsOf: page) else {
            showStartupError("Brakuje plików edytora w pakiecie aplikacji.")
            return
        }
        attempt += 1
        let currentAttempt = attempt
        ready = false
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(EditorResource(data: data), forURLScheme: "keychain-studio")
        if smokeTest { config.websiteDataStore = .nonPersistent() }
        config.userContentController.add(self, name: "pdfImport")
        config.userContentController.add(self, name: "autosave")
        config.userContentController.add(self, name: "theme")
        config.userContentController.add(self, name: "templates")
        if let data = try? Data(contentsOf: projectURL.deletingLastPathComponent().appendingPathComponent("templates.json")),
           let value = String(data: data, encoding: .utf8),
           let encoded = try? JSONEncoder().encode(value),
           let text = String(data: encoded, encoding: .utf8) {
            config.userContentController.addUserScript(WKUserScript(source: "window.studioTemplates=\(text)", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        let legacyTheme = UserDefaults.standard.string(forKey: "studioTheme")
        if let theme = UserDefaults.standard.string(forKey: "studioThemeV2") ?? (legacyTheme == "navy" ? "navy" : nil), ["dark","light","navy"].contains(theme) {
            config.userContentController.addUserScript(WKUserScript(source: "window.studioTheme='\(theme)'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        if let saved = try? String(contentsOf: projectURL, encoding: .utf8),
           let encoded = try? JSONEncoder().encode(saved),
           let safe = String(data: encoded, encoding: .utf8) {
            config.userContentController.addUserScript(WKUserScript(source: "window.studioSaved=\(safe)", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = false
        web.isHidden = true
        window.contentView?.addSubview(web, positioned: .below, relativeTo: nil)
        web.frame = window.contentView?.bounds ?? .zero
        web.autoresizingMask = [.width,.height]
        if attempt.isMultiple(of: 2) {
            editorNavigation = web.loadHTMLString(String(decoding: data, as: UTF8.self), baseURL: nil)
        } else {
            editorNavigation = web.load(URLRequest(url: editorURL))
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in
            guard let self, self.attempt == currentAttempt, !self.ready else { return }
            self.recover("Edytor nie odpowiedział w czasie 6 sekund.")
        }
    }

    private func showStatus(_ message: String, failed: Bool = false) {
        let content = NSView(frame: window.contentView?.bounds ?? .zero)
        let label = NSTextField(wrappingLabelWithString: message)
        label.alignment = .center
        let stack = NSStackView(views: [label])
        stack.orientation = .vertical
        stack.spacing = 14
        if failed {
            stack.addArrangedSubview(NSButton(title: "Uruchom ponownie edytor", target: self, action: #selector(retry)))
            if page != nil {
                stack.addArrangedSubview(NSButton(title: "Otwórz edytor offline w przeglądarce", target: self, action: #selector(openOffline)))
            }
        }
        stack.translatesAutoresizingMaskIntoConstraints = false
        content.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: content.centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: content.centerYAnchor),
            stack.widthAnchor.constraint(lessThanOrEqualTo: content.widthAnchor, multiplier: 0.8)
        ])
        window.contentView = content
    }

    @objc private func retry() {
        attempt = 0
        showStatus("Uruchamianie edytora…")
        startEditor()
    }

    @objc private func openOffline() {
        if let page { NSWorkspace.shared.open(page) }
    }

    private func showStartupError(_ detail: String) {
        ready = true
        let details = lastFailure.isEmpty || lastFailure == detail ? detail : lastFailure + "\n" + detail
        if smokeTest { NSLog("STARTUP FAILED: %@", details); exit(1) }
        let directory = projectURL.deletingLastPathComponent()
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        try? details.write(to: directory.appendingPathComponent("startup-error.txt"), atomically: true, encoding: .utf8)
        showStatus("Nie udało się uruchomić edytora.\n" + details, failed: true)
    }

    private func recover(_ detail: String) {
        if attempt.isMultiple(of: 2) {
            showStartupError(detail)
        } else {
            lastFailure = detail
            showStatus("Ponowne uruchamianie edytora…")
            startEditor()
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard webView === web else { return }
        recover("Proces WebKit został zamknięty.")
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard webView === web, navigation === editorNavigation else { return }
        webView.evaluateJavaScript("Boolean(document.querySelector('.inspector') && document.querySelector('#fields')?.childElementCount)") { [weak self, weak webView] result, error in
            guard let self, let webView, webView === self.web else { return }
            if result as? Bool == true {
                self.ready = true
                self.window.contentView = webView
                webView.isHidden = false
                if self.smokeTest { print("Editor UI ready"); exit(0) }
            } else {
                self.recover(error?.localizedDescription ?? "Interfejs nie zakończył inicjalizacji.")
            }
        }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if webView === web, navigation === editorNavigation { recover(error.localizedDescription) }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if webView === web, navigation === editorNavigation { recover(error.localizedDescription) }
    }

    private func createMenu() {
        let menu = NSMenu()
        let appItem = NSMenuItem()
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "Zakończ Keychain Studio", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu
        menu.addItem(appItem)
        let editItem = NSMenuItem()
        let edit = NSMenu(title: "Edycja")
        for (name, action, key) in [("Wytnij","cut:","x"),("Kopiuj","copy:","c"),("Wklej","paste:","v"),("Zaznacz wszystko","selectAll:","a")] {
            edit.addItem(withTitle: name, action: Selector(action), keyEquivalent: key)
        }
        editItem.submenu = edit
        menu.addItem(editItem)
        NSApp.mainMenu = menu
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if navigationAction.shouldPerformDownload {
            decisionHandler(.download)
        } else if navigationAction.request.url == editorURL || navigationAction.request.url == nil {
            decisionHandler(.allow)
        } else if navigationAction.request.url?.absoluteString == "about:blank" {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.beginSheetModal(for: window) { result in
            completionHandler(result == .OK ? panel.urls : nil)
        }
    }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = suggestedFilename
        panel.canCreateDirectories = true
        panel.beginSheetModal(for: window) { result in
            guard result == .OK, let destination = panel.url else { completionHandler(nil); return }
            // WebKit requires a fresh download destination. Move from a temporary location after writing.
            let temp = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            self.destinations[ObjectIdentifier(download)] = (temp, destination)
            completionHandler(temp)
        }
    }

    private var destinations: [ObjectIdentifier: (URL,URL)] = [:]
    func downloadDidFinish(_ download: WKDownload) {
        guard let (temp, destination) = destinations.removeValue(forKey: ObjectIdentifier(download)) else { return }
        defer { try? FileManager.default.removeItem(at: temp) }
        do {
            let bytes = try Data(contentsOf: temp, options: .mappedIfSafe)
            try bytes.write(to: destination, options: .atomic)
        } catch { presentError(error) }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        if let (temp, _) = destinations.removeValue(forKey: ObjectIdentifier(download)) {
            try? FileManager.default.removeItem(at: temp)
        }
        if (error as NSError).code != NSURLErrorCancelled { presentError(error) }
    }

    private func presentError(_ error: Error) {
        let alert=NSAlert(error:error)
        alert.beginSheetModal(for: window)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard !smokeTest, message.frameInfo.isMainFrame else { return }
        if message.name == "theme", let theme = message.body as? String, ["dark","light","navy"].contains(theme) {
            UserDefaults.standard.set(theme, forKey: "studioThemeV2")
            return
        }
        if ["autosave","templates"].contains(message.name), let saved = message.body as? String, saved.utf8.count <= 10_000_000 {
            try? FileManager.default.createDirectory(at: projectURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            let target = message.name == "templates" ? projectURL.deletingLastPathComponent().appendingPathComponent("templates.json") : projectURL
            do { try Data(saved.utf8).write(to: target, options: [.atomic]) }
            catch { presentError(error) }
            return
        }
        guard message.name == "pdfImport", let input = message.body as? [String: Any],
              let key = input["key"] as? Int, let payload = input["payload"] as? String,
              payload.utf8.count < 23_000_000, let bytes = Data(base64Encoded: payload) else { return }
        DispatchQueue.global(qos: .userInitiated).async {
            let source = Self.renderPDF(bytes)
            DispatchQueue.main.async {
                let result = source.map { "'data:image/png;base64," + $0 + "'" } ?? "null"
                self.web.evaluateJavaScript("window.studioPDF?.[\(key)]?.(\(result))", completionHandler: nil)
            }
        }
    }

    static func renderPDF(_ data: Data) -> String? {
        guard let document = PDFDocument(data: data), let page = document.page(at: 0) else { return nil }
        let box = page.bounds(for: .cropBox)
        guard box.width > 0, box.height > 0 else { return nil }
        let scale = 1400 / max(box.width,box.height)
        let w = max(1,Int((box.width*scale).rounded(.up)))
        let h = max(1,Int((box.height*scale).rounded(.up)))
        guard let ctx = CGContext(data: nil,width:w,height:h,bitsPerComponent:8,bytesPerRow:0,space:CGColorSpaceCreateDeviceRGB(),bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue) else { return nil }
        ctx.scaleBy(x: scale,y: scale)
        ctx.translateBy(x: -box.minX,y: -box.minY)
        page.draw(with: .cropBox,to:ctx)
        guard let image = ctx.makeImage() else { return nil }
        return NSBitmapImageRep(cgImage:image).representation(using:.png,properties:[:])?.base64EncodedString()
    }
}

let application = NSApplication.shared
let delegate = StudioApp()
application.delegate = delegate
application.setActivationPolicy(.regular)
application.run()
