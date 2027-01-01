# Neta

**Paranın en net hâli.** Neta; kredi kartı ekstrelerini, kira ve nakit giderlerini, gelirlerini ve varlıklarını (döviz, altın, gümüş) tek yerde birleştiren gizlilik-öncelikli kişisel finans uygulamasıdır (Web, Android, iOS).

- **%100 Cihaz İçi PDF Analizi:** Banka şifresi istemez. 10 Türk bankasının PDF/TXT/CSV ekstrelerini cihazda (`pdfjs-dist`, EBCDIC & QNB özel font dekoderleri, gerektiğinde yerel OCR) ayrıştırır ve dönem borcuyla **kuruşu kuruşuna mutabakat** yapar.
- **İsteğe Bağlı Bulut Eşitleme:** Oturum açıldığında yalnızca ayrıştırılmış kayıtlar Firebase Firestore üzerinden eşitlenir; ham ekstre PDF'leri ve uygulama kilidi PIN'i cihaz dışına çıkmaz.
- **Verin Rehin Kalmaz:** Yerel JSON/CSV yedekleme ve geri yükleme tüm kullanıcılar için her zaman açıktır; bakım modunda çevrimdışı salt-okunur erişim ve zorunlu güncellemede JSON yedek kurtarma sunulur.

---

## Hızlı Başlangıç

```bash
cd frontend
npm install
npm run dev          # http://localhost:3003
```

İsteğe bağlı yerel loopback OCR servisi (taranmış PDF'ler için):

```bash
pip install -r backend/requirements.txt
python backend/main.py     # http://127.0.0.1:8005
```

Yerel ekstre doğrulama CLI'si (dosya cihazdan çıkmaz):

```bash
npm --prefix frontend run verify -- "C:\yol\ekstre.pdf" --rows
```

---

## Desteklenen Bankalar ve Biçimler

- **10 Türk Bankası (PDF/TXT):** Akbank (Axess / Wings + EBCDIC), Garanti BBVA (Bonus), İş Bankası (Maximum), Dünya Katılım, QNB (CardFinans özel font), Halkbank (Paraf), Enpara, VakıfBank (World), Albaraka, Tombank
- **Genel CSV:** Tarih ve tutar sütunu içeren standart banka dışa aktarımları

---

## Teknoloji Yığını

- **Önyüz & Mobil (`frontend/`):** React 18, TypeScript, Vite, Tailwind CSS, Capacitor 8 (Android & iOS), Recharts, Motion, `pdfjs-dist`, `tesseract.js`, RevenueCat (`@revenuecat/purchases-capacitor`).
- **Bulut (`functions/`, root configs):** Firebase Auth, Firestore, Cloud Functions v2 (`europe-west1`), Hosting, Remote Config, App Check, Crashlytics & Analytics (açık rıza / KVKK opt-in).
- **Mağaza Medyası (`media-studio/`):** Sentetik Türkçe verilerle Remotion + FFmpeg görsel/video üretim stüdyosu.

---

## Temel Komutlar

| Komut | Açıklama |
|---|---|
| `npm --prefix frontend run check:all` | Tam doğrulama (`typecheck` + `rc:validate` + `test` + `build` + `ios:validate` + paket boyut özeti) |
| `npm --prefix frontend run dev` | Yerel geliştirme sunucusu (`:3003`) |
| `npm --prefix frontend run typecheck` | TypeScript tip kontrolü |
| `npm --prefix frontend run test` | Vitest birim testleri |
| `npm --prefix frontend run rc:validate` | `remoteconfig.template.json` şema ve sınır doğrulaması |
| `npm --prefix frontend run build` | Uygulama (`dist/`) + statik SEO/yasal web sitesi (`dist-web/`) derlemesi |
| `npm --prefix frontend run ios:validate` | iOS hedef grafiği, Share Extension ve App Group doğrulaması |
| `npm --prefix functions run check` | Cloud Functions birim testleri |

---

## Dokümantasyon Haritası

- **[AGENTS.md](AGENTS.md)** — Kodlama ajanları için mimari sınırlar, komutlar ve kurallar
- **[PRODUCT.md](PRODUCT.md)** — Güncel ürün kapsamı ve UX ilkeleri
- **[DESIGN.md](DESIGN.md)** & **[MOTION.md](MOTION.md)** — Tasarım sistemi ve animasyon anayasası
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — Çekirdek mimari, ayrıştırma ve senkronizasyon tasarımı
- **[docs/REMOTE_CONFIG_OPS.md](docs/REMOTE_CONFIG_OPS.md)** — Soft/Hard Update, Android In-App Updates, kill-switch'ler ve GCP bütçe koruması
- **[docs/NETA_PRO_MONETIZATION_PRD.md](docs/NETA_PRO_MONETIZATION_PRD.md)** — 4 planlı Neta Pro abonelik ve RevenueCat sunucu mimarisi
- **[docs/SECURITY_AND_PRIVACY.md](docs/SECURITY_AND_PRIVACY.md)** — PDF paylaşım izolasyonu, Firestore/Storage kuralları ve içerik hakları
- **[docs/ASSET_DATA_SOURCES.md](docs/ASSET_DATA_SOURCES.md)** — ECB döviz referans kurları ve varlık değerleme yöntemi
- **[docs/RELEASE_STATUS.md](docs/RELEASE_STATUS.md)** — Web, Google Play, App Store ve Firebase güncel yayın durumu
- **[store_release/README.md](store_release/README.md)** — Mağaza metinleri, gizlilik formları, medya ve inceleme paketi
