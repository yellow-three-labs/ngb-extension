# NGB Extension — Detaylı Geliştirme Planı

> Son güncelleme: 2026-06-01

## Mevcut Durum Özeti

| Alan | Durum |
|---|---|
| Dashboard UI | ✅ Tamamlandı (3 sütun, arama, tema) |
| Settings Modal | ✅ 4-tab MUI-style, persist |
| TabGroups | ✅ Chrome'da çalışıyor |
| Snapshot History | ✅ Timeline + geçmiş görüntüleme |
| Collections | ✅ Kaydet/yükle/sil |
| Import/Export | ✅ JSON |
| Build Pipeline | ✅ Vite + TS, otomatik |
| Cross-browser | ❌ Sadece Chrome |
| Snapshot Restore | ❌ Geri yükleme yok |
| Settings → Background | ❌ Ayarlar background.js'e bağlı değil |
| Browser Identity | ❌ Hangi tarayıcı bilinmiyor |

---

## Phase A: Cross-Browser Foundation (KRİTİK — 3-4 gün)

> Bu olmadan extension sadece Chrome'da çalışır. Her şey buna bağlı.

### A1. `webextension-polyfill` Kurulumu
- `npm install webextension-polyfill` + `@types/webextension-polyfill`
- `src/polyfill.ts` oluştur → `import browser from 'webextension-polyfill'` export
- Tüm `chrome.*` çağrılarını `browser.*` ile değiştir (background.ts, dashboard.ts)
- `vite.config.ts`'ye polyfill'i background entry'e dahil et

### A2. Browser-Specific Manifest Dosyaları
```
public/
├── manifest.chrome.json    ← mevcut (MV3, tabGroups, favicon)
├── manifest.firefox.json   ← MV3, tabGroups YOK, favicon YOK, browser_specific_settings
└── manifest.edge.json      ← Chrome ile aynı (Chromium tabanlı)
```
- `vite.config.ts`'de `--target chrome|firefox|edge` flag'i
- `package.json` scriptleri: `build:chrome`, `build:firefox`, `build:edge`, `build:all`
- Build sonrası doğru manifest'i kopyala

### A3. `tabGroups` API — Optional Yap
- `background.ts`: `chrome.tabGroups` çağrılarını `typeof chrome.tabGroups !== 'undefined'` kontrolü ile sar
- Firefox'ta groups boş array döner, dashboard zaten `groups: win.groups || []` ile handle ediyor
- `manifest.firefox.json`'dan `"tabGroups"` permission'ını kaldır

### A4. `favicon` Permission — Chrome-Only
- `manifest.firefox.json`'dan `"favicon"` permission'ını kaldır
- `web_accessible_resources`'daki `/_favicon/*` Firefox'ta yok
- `helpers.ts` → `getFaviconUrl()`: Firefox'ta `tab.favIconUrl`'i doğrudan kullan (Chrome'daki `/_favicon/` endpoint'i Firefox'ta yok)

### A5. Service Worker vs Event Page
- Chrome/Edge: Service Worker (mevcut)
- Firefox MV3: Event Pages (Service Worker desteği henüz tam değil)
- `manifest.firefox.json`'da `"background": { "scripts": ["background.js"], "type": "module" }`

### A6. Browser Detection Runtime
```typescript
// src/helpers.ts
export function detectBrowser(): string {
  const ua = navigator.userAgent
  if (ua.includes('Firefox')) return 'firefox'
  if (ua.includes('Edg/')) return 'edge'
  if (ua.includes('OPR/')) return 'opera'
  return 'chrome'
}
```

---

## Phase B: Core Feature Completion (2-3 gün)

### B1. Snapshot Geri Yükleme (Restore)
- `dashboard.ts`'ye `restoreSnapshot(data: WindowData[])` metodu ekle
- Mantık:
  1. Kullanıcı geçmiş snapshot'a bakarken "Oturumu Geri Yükle" butonu
  2. Onay dialogu (settings.confirmDeleteWindowsTabs ayarına bağlı)
  3. Her WindowData için: `chrome.windows.create({ url: tabs.map(t => t.url) })`
  4. Grupları yeniden oluştur (`chrome.tabs.group`)
  5. `backToLive()` çağır
- `ngb-dashboard.html`: `isViewingHistory` durumunda header'da buton göster
- Duplicate tab kontrolü: aynı URL zaten açıksa skip veya uyarı

### B2. Settings → Background.js Entegrasyonu
- `background.ts`'de `updateLocalBrowserState()` fonksiyonunda ayarları oku:
  ```typescript
  const settings = await chrome.storage.local.get('ngb_settings')
  ```
- Uygulanacak filtreler:
  - `ignorePinnedTabs` → `tabs.filter(t => !t.pinned)`
  - `ignoreNewTabs` → `chrome://newtab` URL'lerini filtrele
  - `ignoreBrowserFeatureTabs` → `chrome://`, `edge://` URL'lerini filtrele
  - `ignoreSessionBuddy` → Session Buddy extension URL'ini filtrele
  - `bypassIncognito` → `windows.filter(w => !w.incognito)`
- Snapshot limit: `keepMaxEvents` → `history.length > settings.keepMaxEvents` kontrolü
- Snapshot yaş limiti: `keepEventsLast` yıl → eski snapshot'ları temizle

### B3. Collection Geliştirmeleri
- **Rename**: Koleksiyon adına çift tıkla → inline edit
- **Color coding**: Koleksiyonlara renk etiketi (settings.collectionDefaultColor'dan)
- **Export collection**: Tek koleksiyonu JSON olarak dışa aktar
- **Collection count**: Sidebar'da her koleksiyonun yanında sekme sayısı badge'i

### B4. Badge — Tab Count on Icon
- `background.ts`: `chrome.action.setBadgeText({ text: String(totalTabs) })`
- `settings.showTabCountOnIcon` true ise göster
- Badge rengi: `chrome.action.setBadgeBackgroundColor({ color: '#6366f1' })`

---

## Phase C: Browser Identity (1 gün)

### C1. WindowData'ya Browser Field Ekle
```typescript
// types.ts
export interface WindowData {
  // ... mevcut alanlar
  browser?: string  // 'chrome' | 'firefox' | 'edge' | 'opera'
}
```

### C2. Background.ts'de Browser Bilgisi Yakala
- `updateLocalBrowserState()` her window'a `browser: detectBrowser()` ekle
- `detectBrowser()` background script'te `navigator.userAgent`'dan çalışır

### C3. Dashboard'da Göster
- Sidebar header'da: "NGB" + browser badge (Chrome/Firefox/Edge ikonu)
- Window card header'ında: browser ikonu + "Chrome Pencere #1"
- Zaman tünelinde: snapshot'ın hangi tarayıcıdan geldiği

---

## Phase D: UX Polish (2-3 gün)

### D1. Keyboard Shortcuts
- `manifest.json`'a `"commands"` ekle:
  ```json
  "commands": {
    "open-dashboard": { "suggested_key": { "default": "Ctrl+Shift+N" }, "description": "Open NGB Dashboard" },
    "save-snapshot": { "suggested_key": { "default": "Ctrl+Shift+S" }, "description": "Save snapshot now" }
  }
  ```
- `background.ts`: `chrome.commands.onCommand` listener

### D2. Context Menu
- Sağ tık → "NGB: Bu sekmeyi koleksiyona kaydet"
- Sağ tık → "NGB: Tüm sekmeleri kopyala"
- `manifest.json`'a `"contextMenus"` permission ekle

### D3. Popup (Quick View)
- `manifest.json`'a `"default_popup": "ngb-popup.html"` ekle
- Mini popup: sadece sekme sayısı + son snapshot zamanı + "Dashboard'u Aç" butonu
- Ayrı `src/popup.ts` + `ngb-popup.html`

### D4. Copy As — Gerçek Implementasyon
- Settings'teki `copyFormats` checkbox'ları şu an sadece UI
- Dashboard'da seçili sekmeleri kopyalama fonksiyonları:
  - Title → `tabs.map(t => t.title).join('\n')`
  - Markdown → `` tabs.map(t => `- [${t.title}](${t.url})`).join('\n') ``
  - CSV, JSON, HTML, BBCode formatları
- "Kopyala" butonu → `navigator.clipboard.writeText()`

### D5. Notification on Snapshot
- `chrome.notifications.create()` ile snapshot kaydedildiğinde bildirim
- `settings.warnOpenLotsTabs` ile çok sekme açıldığında uyarı

---

## Phase E: Quality & Testing (1-2 gün)

### E1. ESLint + Prettier
- `npm install -D eslint @typescript-eslint/eslint-plugin prettier eslint-config-prettier`
- `.eslintrc.json` + `.prettierrc`
- `package.json`'a `lint` ve `format` scriptleri

### E2. Unit Tests
- `npm install -D vitest`
- `src/helpers.test.ts` → `applyTheme`, `getFaviconUrl`, `groupColorStyle`, `detectBrowser`
- `src/defaults.test.ts` → `DEFAULT_SETTINGS` yapısı

### E3. Build Verification
- `npm run build:all` → tüm browser target'ları derle
- Her target için `dist-chrome/`, `dist-firefox/`, `dist-edge/` ayrı çıktı klasörleri

---

## Phase F: Pre-Launch (1 gün)

### F1. Store Listing
- Chrome Web Store: description, screenshots, promotional images
- Firefox Add-ons: AMO listing
- Edge Add-ons: Edge listing

### F2. Privacy Policy
- Extension hiçbir veri toplamıyor (local-only storage)
- `shareAnonymousStats` toggle'ı için açıklama

### F3. README + CHANGELOG
- Kurulum talimatları (developer mode ile yükleme)
- Feature listesi
- Screenshot'lar

---

## Öncelik Sırası ve Bağımlılıklar

```
Phase A (Cross-Browser)  ←── HER ŞEY BUNA BAĞLI
    │
    ├── Phase B (Core Features)
    │       │
    │       ├── Phase C (Browser Identity) ← A'ya bağlı
    │       │
    │       └── Phase D (UX Polish) ← B'ye bağlı
    │
    └── Phase E (Quality) ← paralel yapılabilir

Phase F (Pre-Launch) ←── en son
```

## Tahmini Süre

| Phase | Süre | Öncelik |
|---|---|---|
| A — Cross-Browser | 3-4 gün | 🔴 Kritik |
| B — Core Features | 2-3 gün | 🟠 Yüksek |
| C — Browser Identity | 1 gün | 🟡 Orta |
| D — UX Polish | 2-3 gün | 🟡 Orta |
| E — Quality | 1-2 gün | 🟢 Düşük |
| F — Pre-Launch | 1 gün | 🟢 Düşük |
| **Toplam** | **~10-14 gün** | |

## Öneri

**Phase A ile başla.** Cross-browser olmadan diğer her şey sadece Chrome'da çalışır ve Firefox desteği geldiğinde refactor gerektirir. Polyfill + manifest ayrımı + tabGroups optional yapılması temeli sağlamlaştırır.

Sonra **Phase B1 (Snapshot Restore)** — en çok istenen özellik, Session Buddy'nin killer feature'ı.
