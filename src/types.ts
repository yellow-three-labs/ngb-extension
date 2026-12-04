export interface TabGroup {
  group_id: number
  title: string
  color: string
  collapsed: boolean
}

export interface TabData {
  tab_id: number
  group_id?: number
  url: string
  title: string
  is_active: boolean
  fav_icon: string | null
  pinned?: boolean
}

export interface WindowData {
  window_id: number
  window_type: 'incognito' | 'normal'
  is_focused: boolean
  tabs: TabData[]
  groups?: TabGroup[]
}

export interface Snapshot {
  id: number
  event_type: 'snapshot' | 'browser_closed'
  timestamp: string
  tabs_count: number
  data: WindowData[]
}

export interface Collection {
  name: string
  data: WindowData[]
  savedAt: string
}

export interface NGBCopyFormats {
  title: boolean
  titleUrl: boolean
  markdown: boolean
  bbcode: boolean
  csv: boolean
  json: boolean
  html: boolean
}

export interface NGBSettings {
  theme: string
  listCurrentWindowFirst: boolean
  confirmCloseWindowsTabs: boolean
  warnOpenLotsTabs: boolean
  enableOptimizations: boolean
  showTabCountOnIcon: boolean
  singleClickClose: boolean
  alwaysShowCounts: boolean
  ignoreSessionBuddy: boolean
  ignoreNewTabs: boolean
  ignorePinnedTabs: boolean
  ignoreBrowserFeatureTabs: boolean
  ignoreIncognito: boolean
  askNameWhenSavingCollections: boolean
  autoNameCollections: boolean
  collectionDefaultColor: string
  confirmDeleteCollections: boolean
  confirmMoveFoldersLinks: boolean
  confirmDeleteFoldersLinks: boolean
  confirmSort: boolean
  confirmUnify: boolean
  confirmReplaceWithOpenTabs: boolean
  confirmDeleteEvents: boolean
  confirmDeleteWindowsTabs: boolean
  keepEventsLast: number
  keepMaxEvents: number
  copyFormats: NGBCopyFormats
  shareAnonymousStats: boolean
}

export interface FilteredWindow {
  window_id: number
  window_type: 'incognito' | 'normal'
  is_focused: boolean
  tabs: (TabData & { safe_icon: string })[]
  groups: TabGroup[]
  display_id: string
  tab_count_text: string
}

export interface FormattedHistory {
  time_text: string
  tabs_count_text: string
  event_icon_text: string
  raw_data: WindowData[]
}
