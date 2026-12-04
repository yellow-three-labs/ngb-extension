import { describe, it, expect } from 'vitest'
import { DEFAULT_SETTINGS } from '../src/defaults'
import type { NGBSettings, WindowData, Snapshot } from '../src/types'
import {
  filterWindows,
  pruneHistory,
  getLatestSnapshot,
  getNextCheckText,
  getBadgeCount,
  isNewTabUrl,
  isBrowserFeatureUrl,
  isSessionBuddyUrl,
} from '../src/state'

function makeSettings(overrides: Partial<NGBSettings> = {}): NGBSettings {
  return { ...DEFAULT_SETTINGS, ...overrides }
}

function makeWindow(overrides: Partial<WindowData> & { tabs?: WindowData['tabs'] } = {}): WindowData {
  return {
    window_id: 1,
    window_type: 'normal',
    is_focused: true,
    tabs: [],
    groups: [],
    ...overrides,
  }
}

function makeTab(overrides: Partial<WindowData['tabs'][number]> = {}): WindowData['tabs'][number] {
  return {
    tab_id: 1,
    url: 'https://example.com',
    title: 'Example',
    is_active: false,
    fav_icon: null,
    ...overrides,
  }
}

function makeSnapshot(overrides: Partial<Snapshot> = {}): Snapshot {
  return {
    id: 1,
    event_type: 'snapshot',
    timestamp: '2026-01-01T10:00:00.000Z',
    tabs_count: 1,
    data: [],
    ...overrides,
  }
}

describe('URL helpers', () => {
  it('yeni sekme URL\'lerini tanır', () => {
    expect(isNewTabUrl('chrome://newtab/')).toBe(true)
    expect(isNewTabUrl('about:newtab')).toBe(true)
    expect(isNewTabUrl('about:blank')).toBe(true)
    expect(isNewTabUrl('edge://newtab/')).toBe(true)
    expect(isNewTabUrl('')).toBe(true)
    expect(isNewTabUrl('https://example.com')).toBe(false)
  })

  it('tarayıcı özellik sayfalarını tanır', () => {
    expect(isBrowserFeatureUrl('chrome://settings/')).toBe(true)
    expect(isBrowserFeatureUrl('edge://extensions/')).toBe(true)
    expect(isBrowserFeatureUrl('brave://rewards')).toBe(true)
    expect(isBrowserFeatureUrl('about:config')).toBe(true)
    expect(isBrowserFeatureUrl('chrome-extension://abcdef/popup.html')).toBe(true)
    expect(isBrowserFeatureUrl('https://example.com')).toBe(false)
  })

  it('Session Buddy URL\'sini tanır', () => {
    expect(isSessionBuddyUrl('chrome-extension://edacconmaakjimmfgnblocblbcdcpbko/main.html')).toBe(true)
    expect(isSessionBuddyUrl('chrome-extension://other/main.html')).toBe(false)
    expect(isSessionBuddyUrl('https://example.com')).toBe(false)
  })
})

describe('filterWindows', () => {
  it('gizli pencereleri varsayılan olarak hariç tutar', () => {
    const windows = [makeWindow({ window_type: 'incognito', tabs: [makeTab()] })]
    const result = filterWindows(windows, makeSettings())
    expect(result).toEqual([])
  })

  it('ignoreIncognito kapalıyken gizli pencereleri tutar', () => {
    const windows = [makeWindow({ window_type: 'incognito', tabs: [makeTab()] })]
    const result = filterWindows(windows, makeSettings({ ignoreIncognito: false }))
    expect(result).toHaveLength(1)
    expect(result[0].tabs).toHaveLength(1)
  })

  it('sabitlenmiş sekmeleri ayara göre filtreler', () => {
    const windows = [makeWindow({
      tabs: [
        makeTab({ tab_id: 1, url: 'https://a.com', pinned: true }),
        makeTab({ tab_id: 2, url: 'https://b.com', pinned: false }),
      ],
    })]
    const result = filterWindows(windows, makeSettings({ ignorePinnedTabs: true }))
    expect(result[0].tabs.map(t => t.tab_id)).toEqual([2])
  })

  it('yeni sekmeleri ayara göre filtreler', () => {
    const windows = [makeWindow({
      tabs: [
        makeTab({ tab_id: 1, url: 'chrome://newtab/' }),
        makeTab({ tab_id: 2, url: 'about:blank' }),
        makeTab({ tab_id: 3, url: '' }),
        makeTab({ tab_id: 4, url: 'https://keep.me' }),
      ],
    })]
    const result = filterWindows(windows, makeSettings({ ignoreNewTabs: true }))
    expect(result[0].tabs.map(t => t.tab_id)).toEqual([4])
  })

  it('tarayıcı özellik sekmelerini (kendi panel dahil) filtreler', () => {
    const windows = [makeWindow({
      tabs: [
        makeTab({ tab_id: 1, url: 'chrome://settings/' }),
        makeTab({ tab_id: 2, url: 'chrome-extension://myext/ngb-dashboard.html' }),
        makeTab({ tab_id: 3, url: 'https://keep.me' }),
      ],
    })]
    const result = filterWindows(windows, makeSettings({ ignoreBrowserFeatureTabs: true }))
    expect(result[0].tabs.map(t => t.tab_id)).toEqual([3])
  })

  it('Session Buddy sekmelerini filtreler', () => {
    const windows = [makeWindow({
      tabs: [
        makeTab({ tab_id: 1, url: 'chrome-extension://edacconmaakjimmfgnblocblbcdcpbko/main.html' }),
        makeTab({ tab_id: 2, url: 'https://keep.me' }),
      ],
    })]
    const result = filterWindows(windows, makeSettings({ ignoreSessionBuddy: true }))
    expect(result[0].tabs.map(t => t.tab_id)).toEqual([2])
  })

  it('filtre sonrası sekmesi kalmayan pencereyi çıkarır', () => {
    const windows = [makeWindow({ tabs: [makeTab({ url: 'chrome://newtab/' })] })]
    const result = filterWindows(windows, makeSettings({ ignoreNewTabs: true }))
    expect(result).toEqual([])
  })

  it('birden fazla kuralı birlikte uygular', () => {
    const windows = [
      makeWindow({
        window_id: 1,
        window_type: 'normal',
        tabs: [
          makeTab({ tab_id: 1, url: 'https://a.com', pinned: true }),
          makeTab({ tab_id: 2, url: 'chrome://newtab/' }),
          makeTab({ tab_id: 3, url: 'https://b.com' }),
        ],
      }),
      makeWindow({
        window_id: 2,
        window_type: 'incognito',
        tabs: [makeTab({ tab_id: 4, url: 'https://secret.com' })],
      }),
    ]
    const settings = makeSettings({ ignorePinnedTabs: true, ignoreNewTabs: true, ignoreIncognito: true })
    const result = filterWindows(windows, settings)
    expect(result).toHaveLength(1)
    expect(result[0].window_id).toBe(1)
    expect(result[0].tabs.map(t => t.tab_id)).toEqual([3])
  })
})

describe('pruneHistory', () => {
  it('keepMaxEvents sınırını uygular (en yeni başta kalır)', () => {
    const history = [
      makeSnapshot({ id: 3, timestamp: '2026-01-03T00:00:00Z' }),
      makeSnapshot({ id: 2, timestamp: '2026-01-02T00:00:00Z' }),
      makeSnapshot({ id: 1, timestamp: '2026-01-01T00:00:00Z' }),
    ]
    const result = pruneHistory(history, makeSettings({ keepMaxEvents: 2, keepEventsLast: 9999 }), new Date('2026-01-04T00:00:00Z'))
    expect(result.map(s => s.id)).toEqual([3, 2])
  })

  it('keepEventsLast yılından eski kayıtları siler', () => {
    const now = new Date('2026-06-01T00:00:00Z')
    const history = [
      makeSnapshot({ id: 2, timestamp: '2026-05-01T00:00:00Z' }), // yeni
      makeSnapshot({ id: 1, timestamp: '2015-01-01T00:00:00Z' }), // 11 yıl önce
    ]
    const result = pruneHistory(history, makeSettings({ keepMaxEvents: 500, keepEventsLast: 10 }), now)
    expect(result.map(s => s.id)).toEqual([2])
  })

  it('sınır ve yaş birlikte uygulanır', () => {
    const now = new Date('2026-06-01T00:00:00Z')
    const history = [
      makeSnapshot({ id: 4, timestamp: '2026-05-01T00:00:00Z' }),
      makeSnapshot({ id: 3, timestamp: '2026-04-01T00:00:00Z' }),
      makeSnapshot({ id: 2, timestamp: '2026-03-01T00:00:00Z' }),
      makeSnapshot({ id: 1, timestamp: '2000-01-01T00:00:00Z' }), // çok eski
    ]
    const result = pruneHistory(history, makeSettings({ keepMaxEvents: 2, keepEventsLast: 10 }), now)
    expect(result.map(s => s.id)).toEqual([4, 3])
  })

  it('boş listeyi olduğu gibi döndürür', () => {
    expect(pruneHistory([], makeSettings(), new Date())).toEqual([])
  })

  it('geçersiz keepMaxEvents değerlerinde geçmişi silmez, varsayılanı kullanır', () => {
    const now = new Date('2026-06-01T00:00:00Z')
    const history = [
      makeSnapshot({ id: 3, timestamp: '2026-05-03T00:00:00Z' }),
      makeSnapshot({ id: 2, timestamp: '2026-05-02T00:00:00Z' }),
      makeSnapshot({ id: 1, timestamp: '2026-05-01T00:00:00Z' }),
    ]
    const cases = ['', 0, -3, NaN, undefined, null, 'abc'] as unknown as number[]
    for (const keepMaxEvents of cases) {
      const result = pruneHistory(history, makeSettings({ keepMaxEvents, keepEventsLast: 10 }), now)
      expect(result.map(s => s.id)).toEqual([3, 2, 1])
    }
  })

  it('geçersiz keepEventsLast değerlerinde geçmişi silmez, varsayılanı kullanır', () => {
    // 2026-05 kayıtları varsayılan 10 yıl penceresinde kalmalı (kesim anı "şimdi"ye düşmemeli)
    const now = new Date('2026-06-01T00:00:00Z')
    const history = [
      makeSnapshot({ id: 2, timestamp: '2026-05-01T00:00:00Z' }),
      makeSnapshot({ id: 1, timestamp: '2026-04-01T00:00:00Z' }),
    ]
    const cases = ['', 0, -1, NaN, undefined, null, 'abc'] as unknown as number[]
    for (const keepEventsLast of cases) {
      const result = pruneHistory(history, makeSettings({ keepMaxEvents: 500, keepEventsLast }), now)
      expect(result.map(s => s.id)).toEqual([2, 1])
    }
  })
})

describe('getLatestSnapshot / getNextCheckText', () => {
  it('en yeni (ilk) kaydı döndürür', () => {
    const history = [
      makeSnapshot({ id: 99, timestamp: '2026-06-01T10:00:00Z' }),
      makeSnapshot({ id: 1, timestamp: '2026-01-01T10:00:00Z' }),
    ]
    expect(getLatestSnapshot(history)?.id).toBe(99)
  })

  it('boş geçmişte undefined döner', () => {
    expect(getLatestSnapshot([])).toBeUndefined()
  })

  it('sonraki kontrol metnini en yeni kayda göre hesaplar', () => {
    const history = [
      makeSnapshot({ timestamp: '2026-06-01T10:00:00Z' }), // en yeni
      makeSnapshot({ timestamp: '2026-01-01T10:00:00Z' }), // en eski
    ]
    const now = new Date('2026-06-01T10:30:00Z').getTime()
    // interval 60 dk, son kayıt 10:00 -> sonraki 11:00, now 10:30 => 30 dk
    expect(getNextCheckText(history, 60, now)).toBe('30 dakika')
  })

  it('geçmiş yoksa tire döner', () => {
    expect(getNextCheckText([], 60, Date.now())).toBe('—')
  })
})

describe('getBadgeCount', () => {
  it('filtrelenmiş pencerelerdeki sekmeleri sayar', () => {
    const windows = [
      makeWindow({ window_type: 'normal', tabs: [makeTab({ url: 'https://a.com' }), makeTab({ url: 'https://b.com' })] }),
      makeWindow({ window_type: 'incognito', tabs: [makeTab({ url: 'https://secret.com' })] }),
    ]
    expect(getBadgeCount(windows, makeSettings({ ignoreIncognito: true }))).toBe(2)
  })
})
