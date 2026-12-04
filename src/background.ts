import type { NGBSettings, Snapshot, WindowData } from './types'
import { DEFAULT_SETTINGS } from './defaults'
import { filterWindows, getBadgeCount, mergeSettings, pruneHistory } from './state'

chrome.action.onClicked.addListener(() => {
  const url = chrome.runtime.getURL('ngb-dashboard.html')
  chrome.tabs.create({ url })
})

const STORAGE_LIMIT = 8 * 1024 * 1024

async function getStorageSize(): Promise<number> {
  const all = await chrome.storage.local.get(null)
  return new Blob([JSON.stringify(all)]).size
}

async function cleanupByStorageLimit(): Promise<void> {
  const size = await getStorageSize()
  if (size < STORAGE_LIMIT) return

  const result = await chrome.storage.local.get(['history_snapshots', 'ngb_settings'])
  const settings = mergeSettings(result.ngb_settings as Partial<NGBSettings>)
  const history = ((result.history_snapshots as Snapshot[]) || [])
  // Depolama sınırına yaklaşıldığında ayarlara göre buda; yine de büyükse en yenileri tut.
  let trimmed = pruneHistory(history, settings)
  if (trimmed.length === history.length && trimmed.length > 0) {
    trimmed = trimmed.slice(0, Math.max(1, Math.floor(trimmed.length / 2)))
  }
  await chrome.storage.local.set({ history_snapshots: trimmed })
}

async function readSettings(): Promise<NGBSettings> {
  const result = await chrome.storage.local.get(['ngb_settings'])
  return mergeSettings(result.ngb_settings as Partial<NGBSettings>)
}

async function collectCurrentWindows(): Promise<WindowData[]> {
  const windows = await chrome.windows.getAll({ populate: true })
  if (windows.length === 0) return []

  return Promise.all(windows.map(async (win) => {
    const tabs = win.tabs || []
    const groupIds = tabs.filter(t => t.groupId > 0).map(t => t.groupId)
    const uniqueIds = [...new Set(groupIds)]
    let groups: chrome.tabGroups.TabGroup[] = []
    if (uniqueIds.length > 0) {
      try {
        groups = await Promise.all(uniqueIds.map(gid => chrome.tabGroups.get(gid)))
      } catch (e) {
        console.log('[NGB] tabGroups.get failed, groups will not show:', (e as Error).message)
      }
    }
    return {
      window_id: win.id || 0,
      window_type: (win.incognito ? 'incognito' : 'normal') as 'incognito' | 'normal',
      is_focused: !!win.focused,
      groups: groups.map(g => ({
        group_id: g.id,
        title: g.title || '',
        color: g.color || 'grey',
        collapsed: g.collapsed,
      })),
      tabs: tabs.map(t => {
        const tab: WindowData['tabs'][number] = {
          tab_id: t.id || 0,
          url: t.url || '',
          title: t.title || '',
          is_active: t.active || false,
          fav_icon: t.favIconUrl || null,
          pinned: t.pinned || false,
        }
        if (t.groupId > 0) tab.group_id = t.groupId
        return tab
      }),
    }
  }))
}

async function updateBadge(settings: NGBSettings, windows: WindowData[]): Promise<void> {
  if (!settings.showTabCountOnIcon) {
    await chrome.action.setBadgeText({ text: '' })
    return
  }
  const count = getBadgeCount(windows, settings)
  await chrome.action.setBadgeBackgroundColor({ color: '#6366f1' })
  await chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' })
}

async function updateLocalBrowserState(sessionType: string = 'live'): Promise<void> {
  try {
    const settings = await readSettings()
    const rawWindows = await collectCurrentWindows()
    if (rawWindows.length === 0) return

    // Canlı durum: filtrelenmiş pencere/sekme setini göster.
    const filtered = filterWindows(rawWindows, settings)
    await chrome.storage.local.set({ live_state: filtered })

    await updateBadge(settings, rawWindows)

    if (sessionType === 'snapshot' || sessionType === 'browser_closed') {
      // Filtre sonrası sekme kalmadıysa anlamsız kayıt atma.
      if (filtered.length === 0) return

      const result = await chrome.storage.local.get(['history_snapshots'])
      const history = ((result.history_snapshots as Snapshot[]) || [])
      const ts = new Date()
      const tabsCount = filtered.reduce((acc, w) => acc + (w.tabs?.length || 0), 0)
      const newSnapshot: Snapshot = {
        id: Date.now(),
        event_type: sessionType as 'snapshot' | 'browser_closed',
        timestamp: ts.toISOString(),
        tabs_count: tabsCount,
        data: filtered,
      }
      history.unshift(newSnapshot)
      const pruned = pruneHistory(history, settings, ts)
      await chrome.storage.local.set({ history_snapshots: pruned })
      await cleanupByStorageLimit()
    }
  } catch (e) {
    console.error('NGB Background Storage Error:', e)
  }
}

let debounceTimeout: ReturnType<typeof setTimeout> | null = null
function triggerStateChange(type: string = 'live') {
  if (debounceTimeout) clearTimeout(debounceTimeout)
  debounceTimeout = setTimeout(() => { void updateLocalBrowserState(type) }, 500)
}

function setupAlarm(minutes: string | number) {
  chrome.alarms.clear('ngbPeriodicAlarm', () => {
    chrome.alarms.create('ngbPeriodicAlarm', { periodInMinutes: parseInt(String(minutes), 10) })
  })
}

async function refreshBadgeFromStorage(): Promise<void> {
  try {
    const [settings, windows] = await Promise.all([readSettings(), collectCurrentWindows()])
    await updateBadge(settings, windows)
  } catch (e) {
    console.error('NGB Badge Refresh Error:', e)
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['snapshotInterval', 'ngb_settings'], (res: { [key: string]: unknown }) => {
    const interval = (res.snapshotInterval as number) || 60
    const settings = mergeSettings(res.ngb_settings as Partial<NGBSettings>)
    chrome.storage.local.set({ snapshotInterval: interval, ngb_settings: settings })
    setupAlarm(String(interval))
  })
  triggerStateChange('snapshot')
})

chrome.runtime.onStartup.addListener(() => {
  void refreshBadgeFromStorage()
})

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace !== 'local') return
  if (changes.snapshotInterval) {
    setupAlarm(String(changes.snapshotInterval.newValue))
  }
  if (changes.ngb_settings) {
    // Ayar değişince (özellikle filtre/rozet) canlı durumu ve rozeti hemen güncelle.
    triggerStateChange('live')
  }
})

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'ngbPeriodicAlarm') triggerStateChange('snapshot')
})

chrome.windows.onRemoved.addListener(async () => {
  const allWins = await chrome.windows.getAll()
  if (allWins.length === 0) await updateLocalBrowserState('browser_closed')
})

chrome.tabs.onRemoved.addListener(() => triggerStateChange())
chrome.tabs.onCreated.addListener(() => triggerStateChange())
chrome.tabs.onUpdated.addListener((_id, change) => { if (change.status === 'complete') triggerStateChange() })
