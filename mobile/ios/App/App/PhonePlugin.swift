import UIKit
import Capacitor

/// Two things a web view on iPhone doesn't do by itself: window.print() and the tap feedback that
/// navigator.vibrate gives on Android. Called from lib/native.ts (nativePrint, nativeHaptic).
@objc(PhonePlugin)
class PhonePlugin: CAPInstancePlugin, CAPBridgedPlugin {
    let identifier = "PhonePlugin"
    let jsName = "Phone"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "printPage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise)
    ]

    /// The system print sheet for the page on screen: AirPrint, or pinch the preview to save it as a PDF.
    @objc func printPage(_ call: CAPPluginCall) {
        let title = call.getString("title") ?? "CGI Homeschool"
        DispatchQueue.main.async { [weak self] in
            guard let webView = self?.bridge?.webView else {
                call.reject("Halaman belum siap dicetak")
                return
            }
            let info = UIPrintInfo(dictionary: nil)
            info.outputType = .general
            info.jobName = title

            let formatter = webView.viewPrintFormatter()
            let margin: CGFloat = 40 // 14 mm, as @page in globals.css
            formatter.perPageContentInsets = UIEdgeInsets(top: margin, left: margin, bottom: margin, right: margin)

            let sheet = UIPrintInteractionController.shared
            sheet.printInfo = info
            sheet.printFormatter = formatter

            let done: UIPrintInteractionController.CompletionHandler = { _, completed, error in
                if let error = error {
                    call.reject(error.localizedDescription)
                } else {
                    call.resolve(["completed": completed])
                }
            }
            if UIDevice.current.userInterfaceIdiom == .pad {
                let middle = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 0, height: 0)
                sheet.present(from: middle, in: webView, animated: true, completionHandler: done)
            } else {
                sheet.present(animated: true, completionHandler: done)
            }
        }
    }

    @objc func haptic(_ call: CAPPluginCall) {
        let style: UIImpactFeedbackGenerator.FeedbackStyle = call.getBool("strong", false) ? .medium : .light
        DispatchQueue.main.async {
            UIImpactFeedbackGenerator(style: style).impactOccurred()
            call.resolve()
        }
    }
}
