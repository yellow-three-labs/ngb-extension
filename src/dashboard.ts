import Alpine from '@alpinejs/csp'
import './style.css'
import type { TabData, WindowData, Snapshot, NGBSettings, Collection, FilteredWindow, FormattedHistory } from './types'
import { DEFAULT_SETTINGS, FALLBACK_ICON } from './defaults'
import { applyTheme, getFaviconUrl, groupColorStyle } from './helpers'

interface NGBComponent {
  liveState: WindowData[]
  history: Snapshot[]
  interval: number
  searchQuery: string
  isViewingHistory: boolean
  activeState: WindowData[]
  isLoading: boolean
  fallbackIcon: string
  isSettingsOpen: boolean
  settings: NGBSettings
  settingsTab: string
  _settingsVisibility: boolean
  collections: Collection[]
  expandedGroups: Record<number, boolean>

  init(): void
  loadData(): void
  saveSettings(): void
  applyTheme(theme: string): void
  getFaviconUrl(pageUrl: string): string
  filteredState: FilteredWindow[]
  formattedHistory: FormattedHistory[]
  totalTabsCount: number
  viewPastSnapshot(snapData: WindowData[]): void
  backToLive(): void
  focusTab(tabId: number, windowId: number): void
  closeTab(tabId: number): void
  openSettings(): void
  closeSettings(): void
  isSettingsModalVisible: boolean
  settingsModalClasses: string
  storageUsage: { mb: string; pct: string }
  nextCheckText: string
  saveCollection(name: string): void
  loadCollection(collection: Collection): void
  deleteCollection(index: number): void
  exportSnapshot(): void
  importSnapshot(): void
  clearHistory(): void
  removeSnapshotsOnly(): void
  setTheme(theme: string): void
  openShortcuts(): void
  saveDiagnostics(): void
  toggleGroup(id: number): void
  getGroupTabs(tabs: (TabData & { safe_icon?: string })[], groupId: number): (TabData & { safe_icon?: string })[]
  getUngroupedTabs(tabs: (TabData & { safe_icon?: string })[]): (TabData & { safe_icon?: string })[]
  isGroupExpanded(id: number): boolean
  groupColorStyle(color: string): string
}

function createComponent(): NGBComponent & ThisType<NGBComponent> {
  return {
    liveState: [],
    history: [],
    interval: 60,
    searchQuery: '',
    isViewingHistory: false,
    activeState: [],
    isLoading: true,
    fallbackIcon: FALLBACK_ICON,
    isSettingsOpen: false,
    settings: { ...DEFAULT_SETTINGS },
    settingsTab: 'tabs',
    _settingsVisibility: false,
    collections: [],
    expandedGroups: {},

    init() {
      console.log('[NGB] init called')
      this.loadData()
      setTimeout(() => {
        if (this.isLoading) {
          console.log('[NGB] fallback timeout fired, forcing isLoading=false')
          this.isLoading = false
        }
      }, 3000)
      chrome.storage.onChanged.addListener((changes) => {
        if (changes.live_state) {
          this.liveState = (changes.live_state.newValue as WindowData[]) || []
          if (!this.isViewingHistory) {
            this.activeState = JSON.parse(JSON.stringify(this.liveState))
          }
        }
        if (changes.history_snapshots) {
          this.history = (changes.history_snapshots.newValue as Snapshot[]) || []
        }
        if (changes.ngb_settings) {
          const s = changes.ngb_settings.newValue as Partial<NGBSettings>
          if (s?.theme) this.applyTheme(s.theme)
        }
      })
    },

    loadData() {
      chrome.storage.local.get(['live_state', 'history_snapshots', 'snapshotInterval', 'ngb_collections', 'ngb_settings'], (res: Record<string, unknown>) => {
        this.liveState = (res.live_state as WindowData[]) || []
        this.history = (res.history_snapshots as Snapshot[]) || []
        this.interval = (res.snapshotInterval as number) || 60
        this.collections = (res.ngb_collections as Collection[]) || []
        this.settings = { ...this.settings, ...((res.ngb_settings as Partial<NGBSettings>) || {}) }
        this.applyTheme(this.settings.theme)
        this.activeState = JSON.parse(JSON.stringify(this.liveState))
        this.isLoading = false
        const totalTabs = this.activeState.reduce((a, w) => a + (w.tabs?.length || 0), 0)
        const totalGroups = this.activeState.reduce((a, w) => a + ((w.groups || []).length), 0)
        console.log('[NGB] loadData completed, tabs:', totalTabs, 'groups:', totalGroups)
      })
    },

    saveSettings() {
      chrome.storage.local.set({
        snapshotInterval: parseInt(String(this.interval), 10) || 60,
        ngb_settings: this.settings,
      })
    },

    applyTheme(theme: string) {
      applyTheme(theme)
    },

    setTheme(theme: string) {
      this.settings.theme = theme
      this.applyTheme(theme)
      this.saveSettings()
    },

    getFaviconUrl(pageUrl: string): string {
      return getFaviconUrl(pageUrl)
    },

    get filteredState(): FilteredWindow[] {
      const query = this.searchQuery ? this.searchQuery.toLowerCase() : ''
      const currentList = this.activeState || []

      return currentList.map((win, index) => {
        const tabs = win.tabs || []
        const filteredTabs = tabs.filter(tab => {
          if (!query) return true
          return (tab.title || '').toLowerCase().includes(query) ||
            (tab.url || '').toLowerCase().includes(query)
        })

        return {
          ...win,
          display_id: '#' + (index + 1),
          tab_count_text: filteredTabs.length + ' Sekme',
          groups: win.groups || [],
          tabs: filteredTabs.map(tab => ({
            ...tab,
            safe_icon: this.getFaviconUrl(tab.url),
          })),
        }
      }).filter((win): win is FilteredWindow => (win.tabs?.length ?? 0) > 0)
    },

    get formattedHistory(): FormattedHistory[] {
      const locale = navigator.language || 'en-US'
      return (this.history || []).filter(snap => !!snap).map(snap => {
        const date = new Date(snap.timestamp)
        const timeText = isNaN(date.getTime())
          ? (snap.timestamp || '').includes(' ') ? (snap.timestamp || '').split(' ')[1] : (snap.timestamp || '')
          : date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
        return {
          time_text: timeText,
          tabs_count_text: (snap.tabs_count || 0) + ' S',
          event_icon_text: snap.event_type === 'browser_closed' ? 'Tarayıcı Kapatıldı' : 'Periyodik Kayıt',
          raw_data: snap.data || [],
        }
      })
    },

    get totalTabsCount() {
      return this.activeState.reduce((acc, win) => acc + (win.tabs ? win.tabs.length : 0), 0)
    },

    viewPastSnapshot(snapData: WindowData[]) {
      this.isViewingHistory = true
      this.activeState = snapData
    },

    backToLive() {
      this.isViewingHistory = false
      this.searchQuery = ''
      this.activeState = JSON.parse(JSON.stringify(this.liveState))
    },

    focusTab(tabId: number, windowId: number) {
      if (this.isViewingHistory || !tabId) return
      chrome.tabs.update(tabId, { active: true }, () => {
        chrome.windows.update(windowId, { focused: true })
      })
    },

    closeTab(tabId: number) {
      if (this.isViewingHistory || !tabId) return
      chrome.tabs.remove(tabId, () => {
        if (chrome.runtime.lastError) return

        this.activeState = (this.activeState as WindowData[]).map(win => ({
          ...win,
          tabs: win.tabs.filter(t => t.tab_id !== tabId),
        })).filter(win => win.tabs.length > 0)

        this.liveState = JSON.parse(JSON.stringify(this.activeState))
      })
    },

    openSettings() {
      this._settingsVisibility = true
    },

    closeSettings() {
      this._settingsVisibility = false
    },

    get isSettingsModalVisible() {
      return this._settingsVisibility
    },

    get settingsModalClasses() {
      const baseClasses = "modal bg-black/50 backdrop-blur-sm fixed inset-0 z-50 flex items-center justify-center"
      return this._settingsVisibility ? `${baseClasses} modal-open` : baseClasses
    },

    get storageUsage() {
      const size = new Blob([JSON.stringify(this.history || [])]).size
      const mb = (size / (1024 * 1024)).toFixed(2)
      const pct = ((size / (10 * 1024 * 1024)) * 100).toFixed(1)
      return { mb, pct }
    },

    get nextCheckText() {
      const snaps = this.history || []
      const lastSnap = snaps[snaps.length - 1]
      if (!lastSnap?.timestamp) return '—'
      const lastTime = new Date(lastSnap.timestamp).getTime()
      const nextTime = lastTime + (this.interval * 60 * 1000)
      const now = Date.now()
      const remaining = Math.max(0, Math.floor((nextTime - now) / 60000))
      if (remaining <= 0) return 'Şimdi'
      if (remaining >= 60) {
        const h = Math.floor(remaining / 60)
        const m = remaining % 60
        return m > 0 ? `${h} saat ${m} dakika` : `${h} saat`
      }
      return `${remaining} dakika`
    },

    saveCollection(name: string) {
      if (!name) return
      const collection = { name, data: JSON.parse(JSON.stringify(this.liveState)), savedAt: new Date().toISOString() }
      this.collections.push(collection)
      chrome.storage.local.set({ ngb_collections: this.collections })
    },

    loadCollection(collection: Collection) {
      this.isViewingHistory = true
      this.activeState = JSON.parse(JSON.stringify(collection.data))
    },

    deleteCollection(index: number) {
      this.collections.splice(index, 1)
      chrome.storage.local.set({ ngb_collections: this.collections })
    },

    exportSnapshot() {
      const blob = new Blob([JSON.stringify(this.liveState, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ngb-snapshot-${Date.now()}.json`
      a.click()
      URL.revokeObjectURL(url)
    },

    importSnapshot() {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json'
      input.onchange = (e: Event) => {
        const file = (e.target as HTMLInputElement).files?.[0]
        if (!file) return
        const reader = new FileReader()
        reader.onload = (ev: ProgressEvent<FileReader>) => {
          try {
            const data = JSON.parse(ev.target?.result as string) as WindowData[]
            this.viewPastSnapshot(data)
          } catch { /* invalid JSON */ }
        }
        reader.readAsText(file)
      }
      input.click()
    },

    clearHistory() {
      chrome.storage.local.set({ history_snapshots: [] }, () => {
        this.history = []
      })
    },

    removeSnapshotsOnly() {
      chrome.storage.local.get('history_snapshots', (res) => {
        const snaps = (res.history_snapshots as Snapshot[]) || []
        const current = snaps[snaps.length - 1]
        chrome.storage.local.set({ history_snapshots: current ? [current] : [] }, () => {
          this.history = current ? [current] : []
        })
      })
    },

    openShortcuts() {
      chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })
    },

    saveDiagnostics() {
      const diag = {
        version: '2.1',
        timestamp: new Date().toISOString(),
        tabsCount: this.totalTabsCount,
        windowsCount: this.activeState.length,
        historyCount: this.history.length,
        collectionsCount: this.collections.length,
        storageUsage: this.storageUsage,
        settings: this.settings,
      }
      const blob = new Blob([JSON.stringify(diag, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ngb-diagnostics-${Date.now()}.json`
      a.click()
      URL.revokeObjectURL(url)
    },

    toggleGroup(id: number) {
      this.expandedGroups = { ...this.expandedGroups, [id]: !(this.expandedGroups[id] !== false) }
    },

    isGroupExpanded(id: number): boolean {
      return this.expandedGroups[id] !== false
    },

    getGroupTabs(tabs: (TabData & { safe_icon?: string })[], groupId: number): (TabData & { safe_icon?: string })[] {
      return tabs.filter(t => t.group_id === groupId)
    },

    getUngroupedTabs(tabs: (TabData & { safe_icon?: string })[]): (TabData & { safe_icon?: string })[] {
      return tabs.filter(t => !t.group_id || t.group_id <= 0)
    },

    groupColorStyle(color: string): string {
      return groupColorStyle(color)
    },
  }
}

Alpine.data('ngbDashboard', () => createComponent() as unknown as Record<string, unknown>)

;(window as unknown as { Alpine: typeof Alpine }).Alpine = Alpine
Alpine.start()
