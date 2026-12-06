import Capacitor
import Foundation
import UIKit

@objc(NetaFileExportPlugin)
final class NetaFileExportPlugin: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
    let identifier = "NetaFileExportPlugin"
    let jsName = "NetaFileExport"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]

    private struct PendingExport {
        let picker: UIDocumentPickerViewController
        let call: CAPPluginCall
        let directory: URL
    }

    private var pending: PendingExport?

    @objc func save(_ call: CAPPluginCall) {
        // The document picker infers the type from the filename extension.
        guard let filename = call.getString("filename"),
              !filename.isEmpty, filename.utf8.count <= 255,
              filename != ".", filename != "..",
              filename.rangeOfCharacter(from: CharacterSet(charactersIn: "/\\").union(.controlCharacters)) == nil,
              let text = call.getString("text"),
              let mimeType = call.getString("mimeType"), !mimeType.isEmpty else {
            call.reject("Geçersiz dışa aktarma bilgisi.")
            return
        }

        let fileManager = FileManager.default
        let directory = fileManager.temporaryDirectory.appendingPathComponent("neta-export-\(UUID().uuidString)", isDirectory: true)
        let file = directory.appendingPathComponent(filename, isDirectory: false)
        do {
            try fileManager.createDirectory(at: directory, withIntermediateDirectories: false)
        } catch {
            call.reject("Dışa aktarma dosyası hazırlanamadı.")
            return
        }
        do {
            try Data(text.utf8).write(to: file, options: .atomic)
        } catch {
            try? fileManager.removeItem(at: directory)
            call.reject("Dışa aktarma dosyası yazılamadı.")
            return
        }

        DispatchQueue.main.async {
            guard self.pending == nil,
                  let presenter = self.bridge?.viewController,
                  presenter.viewIfLoaded?.window != nil,
                  presenter.presentedViewController == nil,
                  !presenter.isBeingDismissed else {
                try? fileManager.removeItem(at: directory)
                call.reject("Dosya seçici açılamadı.")
                return
            }

            let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
            picker.delegate = self
            self.pending = PendingExport(picker: picker, call: call, directory: directory)
            presenter.present(picker, animated: true)
            picker.presentationController?.delegate = self

            DispatchQueue.main.async {
                // UIKit can decline a presentation without calling the picker delegate.
                if picker.presentingViewController == nil && presenter.presentedViewController !== picker {
                    self.finish(picker)?.reject("Dosya seçici açılamadı.")
                }
            }
        }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let call = finish(controller) else { return }
        guard !urls.isEmpty else {
            call.reject("Dosya seçilen konuma kaydedilemedi.")
            return
        }
        call.resolve(["saved": true])
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        finish(controller)?.resolve(["saved": false])
    }

    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        finish(presentationController.presentedViewController)?.resolve(["saved": false])
    }

    private func finish(_ controller: UIViewController) -> CAPPluginCall? {
        guard let pending, pending.picker === controller else { return nil }
        self.pending = nil
        try? FileManager.default.removeItem(at: pending.directory)
        return pending.call
    }
}
