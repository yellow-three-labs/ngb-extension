import type { NGBSettings, Snapshot, TabData, WindowData } from './types'
import { DEFAULT_SETTINGS } from './defaults'

const SESSION_BUDDY_ID = 'edacconmaakjimmfgnblocblbcdcpbko'

export function isNewTabUrl(url: string | undefined | null): boolean {
  if (!url) return true
  return (
    url === 'chrome://newtab/' ||
    url === 'about:newtab' ||
    url === 'about:blank' ||
    url === 'edge://newtab/'
  )
}

export function isBrowserFeatureUrl(url: string | undefined | null): boolean {
  if (!url) return false
  return (
    url.startsWith('chrome://') ||
    url.startsWith('edge://') ||
    url.startsWith('brave://') ||
    url.startsWith('about:') ||
    url.startsWith('chrome-extension://')
  )
}

export function isSessionBuddyUrl(url: string | undefined | null): boolean {
  if (!url) return false
  return url.startsWith(`chrome-extension://${SESSION_BUDDY_ID}/`)
}

export function mergeSettings(raw: Partial<NGBSettings> | undefined | null): NGBSettings {
  return { ...DEFAULT_SETTINGS, ...(raw || {}) }
}

function shouldKeepTab(tab: TabData, settings: NGBSettings): boolean {
  if (settings.ignorePinnedTabs && tab.pinned) return false
  if (settings.ignoreNewTabs && isNewTabUrl(tab.url)) return false
  if (settings.ignoreBrowserFeatureTabs && isBrowserFeatureUrl(tab.url)) return false
  if (settings.ignoreSessionBuddy && isSessionBuddyUrl(tab.url)) return false
  return true
}

/**
 * Pencereleri ve sekmeleri ayarlara göre filtreler.
 * - ignoreIncognito: gizli pencereleri atlar (varsayılan: true)
 * - ignorePinnedTabs / ignoreNewTabs / ignoreBrowserFeatureTabs / ignoreSessionBuddy
 * Filtre sonrası sekmesi kalmayan pencere sonuca dahil edilmez.
 */
export function filterWindows(windows: WindowData[], settings: NGBSettings): WindowData[] {
  const result: WindowData[] = []
  for (const win of windows) {
    if (settings.ignoreIncognito && win.window_type === 'incognito') continue
    const tabs = (win.tabs || []).filter((t) => shouldKeepTab(t, settings))
    if (tabs.length === 0) continue
    result.push({ ...win, tabs })
  }
  return result
}

function safePositiveInt(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n) || n < 1) return fallback
  return Math.floor(n)
}

/**
 * Geçmişi budar: en fazla keepMaxEvents kayıt, keepEventsLast yıldan eski olanlar silinir.
 * Geçmiş en yeni başta tutulur (mevcut sıraya dokunulmaz).
 * Geçersiz/boş/1'den küçük değerlerde varsayılan ayarlara düşer (geçmişi yanlışlıkla silmemek için).
 */
export function pruneHistory(history: Snapshot[], settings: NGBSettings, now: Date = new Date()): Snapshot[] {
  const maxEvents = safePositiveInt(settings.keepMaxEvents, DEFAULT_SETTINGS.keepMaxEvents)
  const years = safePositiveInt(settings.keepEventsLast, DEFAULT_SETTINGS.keepEventsLast)
  const cutoff = new Date(now).getTime() - years * 365 * 24 * 60 * 60 * 1000

  const byAge = (history || []).filter((snap) => {
    const t = new Date(snap.timestamp).getTime()
    if (Number.isNaN(t)) return true // bozuk tarihli kaydı atma, sadece yaş filtresine takılmasın
    return t >= cutoff
  })

  return byAge.slice(0, maxEvents)
}

/** En yeni kayıt (geçmiş en yeni başta tutulur). */
export function getLatestSnapshot(history: Snapshot[]): Snapshot | undefined {
  return (history || [])[0]
}

/**
 * Sonraki kontrol için kalan süre metni.
 * "Son kayıt" = en yeni kayıt (history[0]).
 */
export function getNextCheckText(history: Snapshot[], intervalMinutes: number, nowMs: number = Date.now()): string {
  const last = getLatestSnapshot(history)
  if (!last?.timestamp) return '—'
  const lastTime = new Date(last.timestamp).getTime()
  if (Number.isNaN(lastTime)) return '—'
  const nextTime = lastTime + intervalMinutes * 60 * 1000
  const remaining = Math.max(0, Math.floor((nextTime - nowMs) / 60000))
  if (remaining <= 0) return 'Şimdi'
  if (remaining >= 60) {
    const h = Math.floor(remaining / 60)
    const m = remaining % 60
    return m > 0 ? `${h} saat ${m} dakika` : `${h} saat`
  }
  return `${remaining} dakika`
}

/** Rozet için filtrelenmiş toplam sekme sayısı. */
export function getBadgeCount(windows: WindowData[], settings: NGBSettings): number {
  return filterWindows(windows, settings).reduce((acc, win) => acc + (win.tabs?.length || 0), 0)
}
