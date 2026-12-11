# NGB — Proje Planı

> Son güncelleme: 2026-12-11 · Önceki plan (2026-06-01) bu dosyanın git geçmişinde.

## Hedef

Kullanıcının bütün tarayıcılarını — **bilgisayarda** Chrome, Brave, Chromium, Zen; **telefonda**
Firefox — tek panelden yönetmek:

1. **Sekmeler ve gruplar:** hangi tarayıcıda hangi sekmeler/gruplar açık, tarayıcı tarayıcı göster ve yönet
   (kapat, git, aç, gruba al). **Gizli sekmeler dahil.** Aynı sayfa iki tarayıcıda açıksa bildir.
2. **Gizli sekmeden kaydet:** gizli sekmedeki bir sayfa **NGB'nin kendi kaydedilenler listesine** eklenebilsin
   (tarayıcının yer işaretine değil).
3. **Yer işaretleri:** her tarayıcının **kendi** yer işaretlerini tek ekranda gör, düzenle ve birleştir;
   değişiklik ilgili tarayıcıya geri yazılsın.
4. **Cihazlar:** kendi bilgisayarı + telefonu. Panel ikisinden de açılır (mobil uyumlu).

## Kararlar

| Karar | Neden |
|---|---|
| Sunucu (`ngb-server`, Laravel) **merkez**, en başta yapılır | Birden çok tarayıcı + telefon tek yerde buluşacak; durumu, aynı-sayfa uyarısını ve komut kuyruğunu sunucu tutar |
| Sunucu **bu makinede** (lerd, `ngb.test`) çalışır, bulut yok | Veri dışarı çıkmasın; telefon aynı özel ağdan erişir (bkz. Faz 8) |
| Yer işaretleri eklentinin **`bookmarks` API'si** ile okunur/yazılır | Hem okur hem **yazar** (düzenle/birleştir mümkün); hem Chromium hem Firefox'ta var |
| **Linkwarden kullanılmayacak** | Tarayıcıların kendi yer işaretleri isteniyor, ayrı bir depo değil |
| **HackBrowserData kullanılmayacak** | Salt-okur (yazamaz → birleştiremez), Android yok, kütüphane değil (CLI, internal paketler), Zen/Firefox türevleri resmî listede yok |
| Firefox/Zen için eklenti çatısı (WXT veya eşdeğeri) — Faz 4'te karar | Elle polyfill + ayrı manifest yerine tek kaynaktan Chrome + Firefox (masaüstü ve Android) paketi |
| Telefonda yönetilen tarayıcı **Firefox** olur | Android Chrome'a eklenti kurulamaz, sekmeleri dışarıdan yönetilemez; eklenti kurulabilen tek mobil tarayıcı Firefox **(kullanıcı onayı bekleniyor)** |

## Mevcut durum (2026-12-11)

Çalışan: tam sayfa panel, pencere/sekme/grup görünümü, arama, tema, sekmeye git/kapat,
periyodik ve kapanışta oturum kaydı, zaman tüneli, koleksiyonlar, JSON dışa/içe aktarma.
Faz 0–1 (test altyapısı, CI, ayar filtreleri, geçmiş düzeltmeleri) PR #2'de inceleme bekliyor.

Düzeltilecek / eksik:
- **PR #2'deki `ignoreIncognito` varsayılanı `true`** gizli-sekme isteğine ters → `false` olacak.
- Kaydedilmiş oturum geri yüklenemiyor (yalnız görüntüleniyor).
- Eklenti sunucuyla konuşmuyor; yer işaretlerine hiç dokunmuyor.
- Sunucu: `browser_sessions`'ta `user_id`/`browser` yok; `down()` yanlış tabloyu siliyor.

## Fazlar

Süreler **iş günü** (1 gün ≈ 6 saat). Kod opencode'a yazdırılıp Claude tarafından inceleniyor;
asıl zaman inceleme, tarayıcıda deneme ve düzeltme turlarında.

### Faz 0 — Altyapı · 0,5 gün
- [x] Git + özel GitHub repoları (`ngb-extension`, `ngb-server`)
- [x] Vitest + `chrome.*` mantığı saf fonksiyonlarda; `npm test`, `npm run typecheck`
- [x] GitHub Actions: typecheck + test + build

### Faz 1 — Temel düzeltmeler · 1 gün (PR #2, incelemede)
- [x] Ayarları arka plana bağla (sabitlenmiş/yeni sekme/tarayıcı sayfası filtreleri)
- [x] Geçmiş budama `keepMaxEvents`/`keepEventsLast` ile; `unlimitedStorage`; "son kayıt" hatası; simge rozeti
- [ ] **`ignoreIncognito` varsayılanı `false`** (gizli sekmeler kaydedilsin); ayar kalsın

### Faz 2 — Gizli sekmeden NGB'ye kaydet · 1 gün
- [ ] Sağ tık / panel düğmesi: açık (gizli dahil) sayfayı NGB'nin **kaydedilenler** listesine ekle
- [ ] Kaydedilenler görünümü: ara, aç, sil; tarayıcı yer işaretinden ayrı
- [ ] Gizli pencerede çalışması için kullanıcının "gizli pencerede izin ver" demesi gerektiğini not et

### Faz 3 — Oturum geri yükleme · 1 gün
- [ ] Geçmişten / koleksiyondan "Oturumu geri yükle": pencere + grupları yeniden kur
- [ ] Zaten açık URL'leri atla seçeneği, çok sekme uyarısı; tek pencere/sekme geri yükleme

### Faz 4 — Çapraz tarayıcı · 2–3 gün
- [ ] Eklenti çatısı seçimi; tek kaynaktan Chrome + Firefox (masaüstü **ve** Android) paketi
- [ ] `tabGroups` / `/_favicon/` yalnız Chromium; Firefox'ta `favIconUrl`
- [ ] Tarayıcı kimliği (Chrome/Brave/Chromium/Zen/Firefox) her kayda yazılsın
- [ ] Masaüstü dört tarayıcıda + Android Firefox'ta elle deneme

### Faz 5 — Sunucu merkez · 2 gün
- [ ] `browser_sessions`'a `user_id` + `browser` + `device`; `down()` düzeltmesi; Sanctum korumalı
      `PUT /api/v1/sessions/live`, `GET /api/v1/sessions`, testler
- [ ] Eklenti: ayarlarda sunucu adresi + token; canlı durumu (debounce'lu) gönder, diğerlerini çek

### Faz 6 — Birleşik panel · 3 gün
- [ ] Web panelinde tarayıcı tarayıcı sekme/grup görünümü (gizli dahil)
- [ ] "Aynı sayfa birden çok tarayıcıda açık" uyarısı
- [ ] Panelden yönetim: başka tarayıcıdaki sekmeyi kapat / o tarayıcıda aç / gruba al
- [ ] Mobil uyumlu düzen

### Faz 7 — Yer işaretleri · 3–4 gün
- [ ] Her tarayıcının yer işaretlerini oku (eklenti `bookmarks` API'si), sunucuda birleştir, tek ekranda göster
- [ ] Düzenle (yeniden adlandır, taşı, sil) → ilgili tarayıcıya geri yaz
- [ ] Tarayıcılar arası birleştirme + çift kayıt ayıklama (Chromium/Firefox klasör farkları, çakışma)

### Faz 8 — Telefon erişimi · 1–2 gün
- [ ] Telefon ↔ sunucu: Tailscale gibi özel ağ (internete açmadan)
- [ ] Panel telefondan rahat kullanılabilsin; ana ekrana eklenebilir (PWA)

### Faz 9 — Kullanım kolaylığı ve toparlama · 2 gün
- [ ] Klavye kısayolları, sağ tık menüsü, küçük açılır pencere
- [ ] "Farklı kopyala" biçimleri (başlık, Markdown, CSV, HTML, JSON)
- [ ] Testleri genişlet, README, CHANGELOG

## Süre tahmini

| Faz | İş günü | Kümülatif |
|---|---|---|
| 0 Altyapı | 0,5 (bitti) | 0,5 |
| 1 Temel düzeltmeler | 1 (incelemede) | 1,5 |
| 2 Gizli sekmeden kaydet | 1 | 2,5 |
| 3 Oturum geri yükleme | 1 | 3,5 |
| 4 Çapraz tarayıcı | 2–3 | 5,5–6,5 |
| 5 Sunucu merkez | 2 | 7,5–8,5 |
| 6 Birleşik panel | 3 | 10,5–11,5 |
| 7 Yer işaretleri | 3–4 | 13,5–15,5 |
| 8 Telefon erişimi | 1–2 | 14,5–17,5 |
| 9 Kullanım kolaylığı | 2 | 16,5–19,5 |

- **Toplam: ~17–20 iş günü.**
- Günde 2–3 saat → **~6–8 hafta**; tam gün → **~3,5–4 hafta**.
- Tek tarayıcıda kullanılabilir ilk sürüm (Faz 0–3): **~3,5 iş günü**.
- Masaüstü tüm tarayıcılar tek panelde (Faz 0–6): **~10–12 iş günü**.
- En çok belirsizlik: Faz 4 (çatı geçişi + Android Firefox), Faz 7 (yer işareti birleştirme/çakışma),
  Faz 8 (flatpak tarayıcılar + telefonun yerel sunucuya erişimi ve sertifika).

## Açık sorular

- **Telefonda hangi tarayıcı kullanılıyor; "yönetilen mobil tarayıcı Firefox olur" kısıtı kabul mü?**
  (Android Chrome yönetilemiyor.) Faz 4+ mobil kısmı bu cevaba bağlı.

## Çalışma yöntemi

- Her faz bir/birkaç dal (`feature/...`, `fix/...`), her dal bir PR; merge kullanıcı onayıyla.
- Kodu opencode (ücretsiz modeller) yazar; Claude brief'i hazırlar, diff'i okur, testleri çalıştırır,
  arayüzü tarayıcıda dener, PR'ı açar.
