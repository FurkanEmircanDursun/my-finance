# Neta Frontend

React 18 + TypeScript + Vite + Tailwind CSS + Capacitor 8 (Android & iOS) tabanlı, %100 cihaz içi PDF/CSV ekstre ayrıştırma ve kişisel finans önyüzü.

## Temel Özellikler
- **Cihaz İçi Ayrıştırma & Mutabakat:** 10 Türk bankası (Akbank + EBCDIC, Garanti BBVA, İş Bankası, Dünya Katılım, QNB özel font, Halkbank, Enpara, VakıfBank, Albaraka, Tombank) + genel CSV desteği.
- **İsteğe Bağlı OCR:** Metin katmanı olmayan taranmış PDF'ler için tarayıcı içi `tesseract.js` veya yerel loopback OCR (`127.0.0.1:8005`).
- **Canlı Operasyon & Monetizasyon:** Merkezi Firebase Remote Config, Android Play In-App Updates, RevenueCat Neta Pro ve açık rızaya dayalı telemetri.

## Komutlar
```bash
npm install
npm run dev          # http://localhost:3003
npm run check:all    # typecheck + rc:validate + test + build + ios:validate + paket özeti
npm run build        # üretim derlemesi (dist + dist-web)
```
