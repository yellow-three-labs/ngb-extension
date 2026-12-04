# NGB — Proje Planı

> Son güncelleme: 2026-12-04 · Önceki plan (2026-06-01) bu dosyanın git geçmişinde.

## Hedef

Bilgisayardaki **tüm tarayıcılarda** (Chrome, Brave, Chromium, Zen) açık sekmeleri ve oturumları
**tek panelden** görmek, aramak, kaydetmek ve geri yüklemek. Yer işaretleri ayrı bir araçta
(Linkwarden) tutulur; NGB sekmeyi oraya gönderebilir.

## Kararlar

| Karar | Neden |
|---|---|
| Ana ürün eklenti; `ngb-server` (Laravel) Faz 4'e kadar dondurulur | Tek tarayıcıda işin %90'ı eklentiyle olur; sunucu yalnız tarayıcılar arası görünüm için gerekli |
| Senkron sunucusu bu makinede (lerd, `ngb.test`) çalışır, bulut yok | Dört tarayıcı da aynı bilgisayarda; dışarı veri çıkmaz |
| Yer işaretini sıfırdan yazmak yerine Linkwarden | Etiket, klasör, arşiv, arama zaten var; `~/Projects/linkwarden` kurulu |
| Firefox/Zen desteği için eklenti çatısı (WXT veya eşdeğeri) — Faz 3'te karar | Elle polyfill + ayrı manifest + ayrı build betiği bakımı yerine tek kaynaktan iki paket |

## Mevcut durum (2026-12-04)

Çalışan: tam sayfa panel, pencere/sekme/grup görünümü, arama, tema, sekmeye git/kapat,
periyodik ve kapanışta oturum kaydı, zaman tüneli, koleksiyonlar, JSON dışa/içe aktarma.

Bilinen sorunlar:
- Ayarlar ekranındaki 25+ ayarın hiçbiri arka planda uygulanmıyor (`background.ts` ayar okumuyor).
- Gizli pencere sekmeleri de kaydediliyor.
- `unlimitedStorage` izni yok; depolama dolunca geçmiş 50'den 10'a sessizce kırpılıyor. Kayıt sınırı (50) ayardaki `keepMaxEvents` (500) ile çelişiyor.
- Geçmiş en yeni başta tutuluyor (`unshift`) ama `nextCheckText` ve `removeSnapshotsOnly` "son kayıt" diye **en eskiyi** alıyor.
- Kaydedilmiş oturum geri yüklenemiyor (yalnız görüntüleniyor).
- Test, lint, CI yok.
- Sunucu: `browser_sessions` tablosunda `user_id` yok; `down()` yanlış tabloyu siliyor. Eklenti sunucuyla konuşmuyor.

## Fazlar

Süreler **iş günü** (1 gün ≈ 6 saat odaklı çalışma). Kod opencode'a yazdırılıp Claude tarafından
incelendiği için yazma süresi kısa; asıl zaman inceleme, tarayıcıda deneme ve düzeltme turlarında.

### Faz 0 — Altyapı · 0,5 gün
- [x] Git + özel GitHub reposu (`yellow-three/ngb-extension`, `yellow-three/ngb-server`)
- [ ] Vitest + `chrome.*` için sahte nesne; `npm test`, `npm run typecheck` betikleri
- [ ] GitHub Actions: typecheck + test + build

### Faz 1 — Temel düzeltmeler · 1 gün
- [ ] Ayarları arka plana bağla: sabitlenmiş / yeni sekme / `chrome://`-`about:` / gizli pencere filtreleri
- [ ] `keepMaxEvents` ve `keepEventsLast` (yıl) ile geçmiş temizliği; sabit 50 ve "10'a kırp" kaldırılsın
- [ ] `unlimitedStorage` izni
- [ ] "Son kayıt" hatası (`nextCheckText`, `removeSnapshotsOnly`)
- [ ] Simge üstünde sekme sayısı (`showTabCountOnIcon`)

### Faz 2 — Geri yükleme · 1 gün
- [ ] Geçmişten / koleksiyondan "Oturumu geri yükle": pencereleri ve sekme gruplarını yeniden kur
- [ ] Zaten açık URL'leri atla seçeneği, çok sekme uyarısı (`warnOpenLotsTabs`)
- [ ] Tek pencere / tek sekme geri yükleme

### Faz 3 — Çapraz tarayıcı · 2–3 gün
- [ ] Eklenti çatısı seçimi ve geçiş; Chrome + Firefox paketleri tek kaynaktan
- [ ] `tabGroups` ve `/_favicon/` yalnız Chromium'da; Firefox'ta `favIconUrl`
- [ ] Tarayıcı kimliği (Chrome / Brave / Chromium / Zen) her kayda yazılsın
- [ ] Dört tarayıcıda elle deneme (hepsi flatpak)

### Faz 4 — Tarayıcılar arası panel (ngb-server) · 3–4 gün
- [ ] Sunucu: `browser_sessions`'a `user_id` + `browser` + `device`; `down()` düzeltmesi; Sanctum korumalı
      `PUT /api/v1/sessions/live`, `GET /api/v1/sessions`, testler
- [ ] Eklenti: ayarlarda sunucu adresi + token; canlı durumu (debounce'lu) gönder, diğer tarayıcıları çek
- [ ] Panelde tarayıcı sekmesi/filtresi; başka tarayıcıdaki sekmeyi bu tarayıcıda açma
- [ ] Risk: flatpak tarayıcıların lerd'in yerel sertifikasına güvenmesi — erken denenmeli

### Faz 5 — Linkwarden bağlantısı · 1–2 gün
- [ ] Ayarlarda Linkwarden adresi + erişim anahtarı
- [ ] Sekme / pencere / koleksiyonu Linkwarden'a gönder (sağ tık ve panel düğmesi)

### Faz 6 — Kullanım kolaylığı · 2 gün
- [ ] Klavye kısayolları (paneli aç, şimdi kaydet), sağ tık menüsü, küçük açılır pencere
- [ ] "Farklı kopyala" biçimleri gerçekten çalışsın (başlık, Markdown, CSV, HTML, JSON)

### Faz 7 — Kalite ve (isteğe bağlı) yayın · 1–2 gün
- [ ] Testleri genişlet, README, CHANGELOG
- [ ] Mağazaya çıkılacaksa: Chrome Web Store + AMO kaydı, gizlilik metni

## Süre tahmini

| Faz | İş günü | Kümülatif |
|---|---|---|
| 0 Altyapı | 0,5 | 0,5 |
| 1 Temel düzeltmeler | 1 | 1,5 |
| 2 Geri yükleme | 1 | 2,5 |
| 3 Çapraz tarayıcı | 2–3 | 4,5–5,5 |
| 4 Tarayıcılar arası panel | 3–4 | 7,5–9,5 |
| 5 Linkwarden | 1–2 | 8,5–11,5 |
| 6 Kullanım kolaylığı | 2 | 10,5–13,5 |
| 7 Kalite / yayın | 1–2 | 11,5–15,5 |

- **Toplam: ~12–16 iş günü.**
- Günde 2–3 saat ayırılırsa **~4–6 hafta**; tam gün çalışılırsa **~2,5–3 hafta**.
- **Kullanılabilir ilk sürüm** (tek tarayıcıda güvenilir kayıt + geri yükleme, Faz 0–2): **~2,5 iş günü**.
- **Asıl hedef** (dört tarayıcı tek panelde, Faz 0–4): **~8–10 iş günü**.
- Faz 5–7 isteğe bağlı; ihtiyaç oldukça yapılır.
- Belirsizlik en çok Faz 3 (çatı geçişi) ve Faz 4'te (flatpak + yerel sertifika, iki repo birlikte).

## Çalışma yöntemi

- Her faz bir veya birkaç dal (`feature/...`, `fix/...`), her dal bir PR; merge kullanıcı onayıyla.
- Kodu opencode (ücretsiz modeller) yazar; Claude brief'i hazırlar, diff'i okur, testleri kendi çalıştırır,
  arayüz işini tarayıcıda dener, PR'ı açar.
