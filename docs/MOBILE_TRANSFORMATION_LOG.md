# Mizan Mobil Çekirdek Sertleştirme & Mimari Devir Kaydı

**Dal:** `feature/tokyo-4.0`
**Tarih:** 2026-12-05
**Kapsam:** Faz 1 (Acil WebView & Mobil Kabuk Sertleştirme) + Faz 2 (State İzolasyonu, Deterministik Mobil Navigasyon/Sheet Mimarisi ve Monolitik Ekran Modülerleştirme)

---

## 1. Faz 1 ve Faz 2 Durumu

| Faz | Durum | Özet |
| --- | --- | --- |
| **Faz 1 — WebView & Mobil Kabuk Sertleştirme** | **Tamamlandı (Yeşil)** | Viewport zoom kilidi, Android `WebSettings` (`setTextZoom(100)`, zoom kontrolleri kapalı), `AndroidManifest.xml` `adjustResize`, global metin seçimi kilidi, `@capacitor/keyboard@^8.0.6`, safe-area birleştirmesi ve tek mobil kabuk/klavye yönetimi tamamlandı; Android & iOS senkronizasyonu doğrulandı. |
| **Faz 2 — State İzolasyonu & Mobil Navigasyon Mimarisi** | **Tamamlandı (Yeşil)** | `AppStore` 5 bağımsız context dilimine bölündü, pasif sekmeler `StoreActivityBoundary` ile re-render'dan izole edildi, `navigation.ts` / `ResponsiveFlowHost.tsx` kırılgan `history.go(-steps)` + `closedFlowIds` döngüsünden deterministik tab-stack + birleşik overlay stack mimarisine geçirildi, mobil bottom-sheet'lere `--ease-ios` geçiş, backdrop, tutamak + drag-to-dismiss ve `hapticTap` eklendi, 4 büyük ekran alt bileşenlere bölündü ve yeni Vitest testleri eklendi. |

**Dokunulmaz Çekirdek Koruması:** `frontend/src/core/`, `domain/`, `analytics/`, `ingest/`, `sync/`, `functions/`, Android `SharedPdfPlugin.java` / `SharedPdfCopy.java` ve iOS `ShareExtension` / `SharedPdfInbox.swift` dosyalarına dokunulmadı; sıfır regresyon doğrulandı.

---

## 2. Değişen Dosyalar ve Kısa Gerekçeleri

### Faz 1 — Mobil Kabuk, WebView & Klavye
- `frontend/index.html`: `<meta name="viewport">` etiketi `maximum-scale=1, user-scalable=no, viewport-fit=cover` ile kilitlendi.
- `frontend/android/app/src/main/java/com/faraday/followfinance/MainActivity.java`: `onCreate` ve `onConfigurationChanged` içinde `WebSettings` sertleştirmesi (`setTextZoom(100)`, `setSupportZoom(false)`, `setBuiltInZoomControls(false)`, `setDisplayZoomControls(false)`) eklendi; `SharedPdfPlugin` kaydı korundu.
- `frontend/android/app/src/main/AndroidManifest.xml`: `MainActivity` tanımına `android:windowSoftInputMode="adjustResize"` eklendi (tüm PDF `SEND`/`SEND_MULTIPLE`/`VIEW` Share Intent filtreleri korundu).
- `frontend/package.json` & `frontend/package-lock.json`: `@capacitor/keyboard@^8.0.6` eklendi.
- `frontend/capacitor.config.ts`: `plugins.Keyboard` (`resize: KeyboardResize.Native`, `resizeOnFullScreen: true`, `autoBackdropColor: 'dom'`) tanımlandı ve `@capacitor/keyboard` iOS `includePlugins` listesine eklendi.
- `frontend/src/styles/tokens.css`: `--safe-top/bottom/left/right` değişkenleri hem `env(safe-area-inset-*)` hem Capacitor 8 `SystemBars` `--safe-area-inset-*` değerlerini birlikte destekleyecek şekilde `max(...)` ile birleştirildi.
- `frontend/src/styles/index.css`: `html` için `-webkit-text-size-adjust: 100%; text-size-adjust: 100%;` ve global `user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;` eklendi; yalnızca metin giriş alanları, `[contenteditable="true"]` ve `[data-selectable="true"]` hariç tutuldu.
- `frontend/src/platform/native.ts`: `@capacitor/keyboard` dinleyicisi (`onKeyboardChange`) ve iOS klavye tema senkronu (`Keyboard.setStyle`) eklendi.
- `frontend/src/styles/workspace.css` & `frontend/src/app/workspace-shell.css`: Çakışan mobil `position: fixed` / `position: static` bottom bar ve içerik alt boşluğu kuralları `workspace-shell.css` altında tek mobil kabukta birleştirildi; `[data-keyboard-open]` durumunda bottom bar temizce gizlenir.
- `frontend/src/app/App.tsx` & `frontend/src/ui/Modal.tsx`: `visualViewport` dinleyicilerindeki `scale > 1.01` kilitlenme hatası giderildi; native `@capacitor/keyboard` olayları ile web `visualViewport` birleştirildi, aktif input odaklandığında klavye üstünde görünür alanda tutuluyor.
- `frontend/android/app/capacitor.build.gradle`, `frontend/android/capacitor.settings.gradle`, `frontend/ios/App/CapApp-SPM/Package.swift`, `frontend/ios/App/App.xcodeproj/project.pbxproj`: `npx cap sync android` ve `npm run ios:sync` çıktıları.

### Faz 2 — State İzolasyonu, Deterministik Navigasyon & Modülerleştirme
- `frontend/src/store/slices.tsx` & `frontend/src/store/AppStore.tsx`: Monolitik `StoreContext`, 5 bağımsız dilime ayrıldı (`StoreDispatchContext`, `AuthSyncContext`, `PeriodStoreContext`, `FinancialDataContext`, `DerivedAnalyticsContext`); geriye dönük `useStore()` korundu ve pasif sekmelerin gereksiz re-render'ını kesen `StoreActivityBoundary` eklendi.
- `frontend/src/app/App.tsx`, `AccountPanel.tsx`, `SyncIndicator.tsx`, `AccountLegalGate.tsx`, `GoogleConnectButton.tsx`, `AppleConnectButton.tsx`, `ReleaseEntryGate.tsx`, `ScopeButton.tsx`, `sheets.tsx`, `useCloudServices.ts`, `useReminderSync.ts`, `frontend/src/ui/useTransactionDelete.ts`: Kabuk, geçit ve yardımcı bileşenler ilgili hedef dilim hook'larına (`useAuthSync`, `usePeriodStore`, `useFinancialData`, `useDerivedAnalytics`, `useStoreDispatch`) geçirildi; `WorkspaceRouteFrame` içeriği `StoreActivityBoundary` içine alındı.
- `frontend/src/app/navigation.ts`, `frontend/src/app/ResponsiveFlowHost.tsx`, `frontend/src/platform/native.ts`: Kırılgan `window.history.go(-steps)` ve `closedFlowIds` atlama döngüsü kaldırıldı; deterministik route stack + birleşik LIFO overlay stack (`pushOverlay`, `removeOverlay`, `dismissOverlay`, `popTopOverlay`, `handleHardwareBack`) kuruldu. Android donanım geri tuşu (`setNavigationBackHandler`) ve iOS swipe-back kilidi (`setNativeOverlayOpen` → `MizanNavigationGesturesPlugin`) tek kaynaktan yönetiliyor.
- `frontend/src/ui/Modal.tsx`, `frontend/src/ui/modal.css`, `frontend/src/app/workspace-shell.css`: Mobil `FlowScreen` ve `Modal` bileşenleri birleşik overlay stack'e bağlandı; `--ease-ios` açılış/kapanış, backdrop, tutamak (`mizan-sheet-handle`), momentum + direnç destekli drag-to-dismiss (`applySheetDragResistance`, `shouldDismissSheetDrag`) ve `hapticTap` geri bildirimi eklendi (`prefers-reduced-motion` uyumlu).
- `frontend/src/views/TransactionsSheet.tsx` (**874 → 102 satır**): `views/transactions/TransactionList.tsx` ve `views/transactions/FinancialCalendarView.tsx` alt modüllerine ayrıldı.
- `frontend/src/views/FutureView.tsx` (**1.206 → 291 satır**): `views/future/BudgetBalanceSection.tsx`, `PaymentsSections.tsx`, `ForecastAndGoalSections.tsx` ve `WhatIfScenarioBridge.tsx` alt modüllerine ayrıldı.
- `frontend/src/app/ImportSheet.tsx` (**1.246 → 153 satır**): `app/import/importUtils.ts`, `FailedOutcomesPanel.tsx`, `ImportPicker.tsx` ve `ImportResultSummary.tsx` alt modüllerine ayrıldı.
- `frontend/src/views/AnalysisView.tsx` (**1.860 → 634 satır**): `views/analysis/analysisHelpers.tsx`, `CategoryExplorerSection.tsx`, `DailySpendingPanel.tsx`, `AssetHistorySection.tsx` ve `MonthOverMonthRadar.tsx` alt modüllerine ayrıldı.
- `frontend/src/store/slices.test.ts`, `frontend/src/ui/Modal.test.ts`, `frontend/src/app/navigation.test.ts`: State dilim izolasyonu, pasif sekme dondurma/çözme, LIFO overlay + donanım geri tuşu ve bottom-sheet sürükleme fiziği için yeni Vitest birim testleri eklendi.

---

## 3. Çalıştırılan Doğrulama Komutları ve Sonuçları

| Aşama | Komut | Sonuç |
| --- | --- | --- |
| Faz 1 — Typecheck | `cd frontend && npm run typecheck` | **BAŞARILI** (0 hata) |
| Faz 1 — Unit Tests | `cd frontend && npm test` | **BAŞARILI** (80/80 dosya, 918 test geçti; 1 emulator testi skipped) |
| Faz 1 — Production Build | `cd frontend && npm run build` | **BAŞARILI** (3.27s) |
| Faz 1 — Android Sync | `cd frontend && npx cap sync android` | **BAŞARILI** (10 eklenti, `@capacitor/keyboard@8.0.6` dahil) |
| Faz 1 — iOS Sync & Share Check | `cd frontend && npm run ios:sync && npm run ios:validate` | **BAŞARILI** (`App` + `MizanShare`, App Groups ve PDF aktivasyonu doğrulandı) |
| Faz 2 — Typecheck | `cd frontend && npm run typecheck` | **BAŞARILI** (0 hata) |
| Faz 2 — Unit Tests | `cd frontend && npm test` | **BAŞARILI** (82/82 dosya, **926 test geçti**; 1 emulator testi skipped) |
| Faz 2 — Production Build | `cd frontend && npm run build` | **BAŞARILI** (3.29s) |
| Faz 2 — Android Sync | `cd frontend && npx cap sync android` | **BAŞARILI** (10 eklenti) |
| Faz 2 — Android Java Compile | `cd frontend/android && JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ANDROID_HOME="$HOME/Library/Android/sdk" sh gradlew :app:compileDebugJavaWithJavac --console=plain` | **BAŞARILI** (BUILD SUCCESSFUL in 21s; `MainActivity.java` ve `:capacitor-keyboard` temiz derlendi) |
| Faz 2 — iOS Sync & Share Check | `cd frontend && npm run ios:sync && npm run ios:validate` | **BAŞARILI** (`App` + `MizanShare` hedef grafı doğrulandı) |

---

## 4. Gerçek Android & iOS Cihaz Kabul Kontrol Listesi (Go/No-Go)

- [ ] **Metin Seçimi & Büyüteç Kilidi (iOS + Android):** Kokpit, İşlemler, Kartlar ve Analiz ekranlarında başlık, kart, tutar ve işlem satırlarına uzun basıldığında metin seçimi veya iOS büyüteci çıkmamalı; yalnızca arama kutusu, tutar/açıklama inputları ve farklı kart sahibi onay adı (`data-selectable="true"`) seçilebilir olmalı.
- [ ] **%125 Sistem Yazı Boyutu & Zoom Kilidi (Android + iOS):** Android sistem yazı boyutunu %125–%130 yapıp uygulamayı aç (veya çalışırken değiştir); yazı/kart taşması olmamalı, pinch-to-zoom ile ekran büyümemeli, input odağında iOS Safari/WKWebView otomatik zoom yapmamalı.
- [ ] **Klavye + Bottom Bar + Safe-Area (Android targetSdk 36 + iOS Çentik/Dynamic Island):**
  - Arama kutusuna veya İşlem Ekle tutar/not alanına dokun: klavye açıldığında alt sekme çubuğu (bottom bar) klavyenin üstüne tırmanmamalı, temizce gizlenmeli ve içerik rahatça kayabilmeli.
  - Klavye kapandığında bottom bar alt gesture bar ile çakışmadan yerine gelmeli.
  - Üst başlık çentik / Dynamic Island / saat altına girmemeli.
- [ ] **Android Donanım Geri Tuşu & iOS Swipe-Back:**
  - Açık bir bottom-sheet üzerinde `ConfirmDialog` aç → Android geri tuşu önce dialogu, ikinci basışta sheet'i, üçüncü basışta detay ekranını kapatmalı; Kokpit kökünde geri tuşu uygulamadan temiz çıkmalı.
  - iOS'ta bir sheet açıkken sol kenardan kaydırma alttaki sayfayı geriye atmamalı; sheet kapandıktan sonra Kart Detayı / Ekstre Detayı ekranında kenar kaydırması (swipe-back) normal çalışmalı.
- [ ] **Bottom-Sheet Akıcılığı & Drag-to-Dismiss:** İşlem Ekle, Dönem Seç ve Ekstre Yükle sheet'leri alttan akıcı açılmalı, üst tutamaktan aşağı çekildiğinde veya hızlı fiske atıldığında yumuşakça kapanıp hafif haptik (`hapticTap`) vermeli; backdrop'a dokununca kapanmalı.
- [ ] **PDF Share Intent (Android) & Share Extension (iOS):** Banka uygulamasından veya Dosyalar'dan bir PDF ekstreyi Mizan'a paylaş; `ImportSheet` doğrudan açılıp cihaz içinde ayrıştırma ve mutabakatı hatasız çalıştırmalı.
- [ ] **Gizlilik & PIN Kilidi:** Uygulamayı arka plana alıp geri dönünce PIN kilidi devreye girmeli; göz simgesi (privacy mask) tüm tutar ve grafikleri bulanıklaştırmalı.

---

## 5. Açık Riskler / Bir Sonraki Adım

- **iOS Firebase Konfigürasyonu (`GoogleService-Info.plist`):** Yerel makinede `frontend/ios/App/App/GoogleService-Info.plist` repoda izlenmediği için `npm run ios:sync` şu an çevrimdışı 6 iOS eklentisiyle (`Package.swift`) senkronlandı. Fiziksel iPhone'a Firebase Auth / Crashlytics / App Check destekli derleme almadan önce `GoogleService-Info.plist` yerine konup yeniden `cd frontend && npm run ios:sync && npm run ios:validate` çalıştırılmalıdır.
- **Sonraki Adım (Faz 3 Önerisi):** Fiziksel cihaz kabul testlerinin ardından liste sanallaştırma (çok büyük ekstre geçmişleri için `TransactionList`), kalan büyük görünümlerin (`MonthAnalysisView.tsx`, `AssetsView.tsx`) modülerleştirilmesi ve WebView performans telemetrisinin cihaz üzerinde profillenmesi.
