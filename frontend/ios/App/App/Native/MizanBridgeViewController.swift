import Capacitor
import StoreKit
import UIKit
import WebKit

final class MizanBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        webView?.allowsBackForwardNavigationGestures = true
        bridge?.registerPluginInstance(SharedPdfPlugin())
        bridge?.registerPluginInstance(MizanNavigationGesturesPlugin())
        bridge?.registerPluginInstance(MizanHapticsPlugin())
        bridge?.registerPluginInstance(NetaFileExportPlugin())
        bridge?.registerPluginInstance(NetaStoreReviewPlugin())
    }
}

@objc(NetaStoreReviewPlugin)
final class NetaStoreReviewPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "NetaStoreReviewPlugin"
    let jsName = "NetaStoreReview"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "requestReview", returnType: CAPPluginReturnPromise)
    ]

    @objc func requestReview(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let scene = self.bridge?.viewController?.view.window?.windowScene {
                SKStoreReviewController.requestReview(in: scene)
                call.resolve(["requested": true])
            } else {
                call.resolve(["requested": false])
            }
        }
    }
}

@objc(MizanHapticsPlugin)
final class MizanHapticsPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "MizanHapticsPlugin"
    let jsName = "MizanHaptics"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "play", returnType: CAPPluginReturnPromise)].compactMap { $0 }

    @objc func play(_ call: CAPPluginCall) {
        guard let style = call.getString("style") else {
            call.reject("Missing haptic style")
            return
        }
        DispatchQueue.main.async {
            switch style {
            case "selection":
                UISelectionFeedbackGenerator().selectionChanged()
            case "impact":
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
            case "warning":
                UINotificationFeedbackGenerator().notificationOccurred(.warning)
            default:
                call.reject("Unknown haptic style")
                return
            }
            call.resolve()
        }
    }
}

@objc(MizanNavigationGesturesPlugin)
final class MizanNavigationGesturesPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "MizanNavigationGesturesPlugin"
    let jsName = "MizanNavigationGestures"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setOverlayOpen", returnType: CAPPluginReturnPromise)
    ]

    @objc func setOverlayOpen(_ call: CAPPluginCall) {
        guard let open = call.getBool("open") else {
            call.reject("Missing overlay state")
            return
        }
        DispatchQueue.main.async {
            // Sheet dismissal stays with the sheet. WKWebView swipes navigate
            // page history again as soon as the last sheet closes.
            self.bridge?.webView?.allowsBackForwardNavigationGestures = !open
            call.resolve()
        }
    }
}
