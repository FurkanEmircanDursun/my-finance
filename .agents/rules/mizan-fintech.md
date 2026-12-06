---
trigger: always_on
description: "Mizan React + Capacitor (Android/iOS/Web) kişisel finans ve cihaz içi kredi kartı ekstre analizi proje anayasası"
---
# Mizan Proje Standartları

- **Gerçek Teknoloji Yığını:** Önyüz ve mobil katman `frontend/` altında **React 18 + TypeScript + Vite + Tailwind CSS + Capacitor 8 (Android & iOS)** ile yazılmıştır. Bulut katmanı **Firebase (Auth, Firestore v3 sharded bucket şeması, Cloud Functions v2, Remote Config, Storage, Crashlytics, Analytics)**; isteğe bağlı yerel OCR `backend/main.py` üzerindedir.
- **İş Mantığı Sınırı (Dokunulmaz Çekirdek):** `frontend/src/core/`, `domain/`, `analytics/`, `ingest/` ve `sync/` katmanları React'tan tamamen bağımsız saf TypeScript çekirdeğidir. UI/UX yenilemelerinde 6 banka ekstre ayrıştırıcısı (Akbank + EBCDIC, Garanti, İş Bankası, Dünya Katılım, QNB özel font, Halkbank + CSV), mikro hassasiyetli (`1e6`) varlık/döviz/altın/gümüş hesapları, Firestore v3 şeması (`meta/syncIndex`, `txMonths/{YYYY-MM[#N]}`, `statementYears/{YYYY[#N]}`) ve Android Share Intent / iOS Share Extension akışları kırılmadan korunur.
- **Cihaz İçi PDF Analizi & Mutabakat:** Kredi kartı PDF ekstreleri %100 cihaz içinde (`pdfjs-dist` + EBCDIC/QNB dekoderleri + gerekirse tarayıcı içi `tesseract.js` veya kullanıcının açık izniyle yerel `localhost` OCR) ayrıştırılır; ham PDF veya ekstre satırları harici sunucuya gönderilmez. Satır toplamı ile dönem borcu mutabakatı (`reconcile.ts`) bozulmaz; uyuşmazlıkta kullanıcıya açık düzeltme akışı sunulur.
- **Mobil-Öncelikli Native Hissiyat:** WebView'da metin seçimi (`user-select: none`, `-webkit-touch-callout: none` — inputlar hariç), yanlışlıkla zoom (`maximum-scale=1, user-scalable=no`, Android `setTextZoom(100)`, `-webkit-text-size-adjust: 100%`), klavye + bottom bar taşması ve safe-area ihlalleri kesinlikle önlenir.
- **Gizlilik & KVKK:** Bakiye gizleme (privacy mask), uygulama arka plana geçince PIN kilidi, geçici paylaşılan PDF'lerin işlem/süre sonrası temizlenmesi, Analytics/Crashlytics/Push için açık rıza (opt-in) ve sıfır PII loglama zorunludur.
- **Kanıtla Doğrula & Faz Hafızası:** Her değişiklik sonrası ilgili Vitest / Functions / Android / iOS kontrolleri çalıştırılır; mimari, ürün, tasarım ve faz devir kararları `docs/` ve `marketing/` altındaki Markdown belgelerinde tutulur.
