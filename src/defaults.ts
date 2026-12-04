import type { NGBSettings } from './types'

export const FALLBACK_ICON = 'data:image/svg+xml;charset=utf-8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%239CA3AF"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.53c-.26-.81-1-1.4-1.9-1.4h-1v-3c0-.55-.45-1-1-1h-6v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.4z"/></svg>'

export const GROUP_COLOR_MAP: Record<string, string> = {
  grey: 'bg-gray-200 text-gray-700 border-gray-300',
  blue: 'bg-blue-100 text-blue-700 border-blue-300',
  red: 'bg-red-100 text-red-700 border-red-300',
  yellow: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  green: 'bg-green-100 text-green-700 border-green-300',
  pink: 'bg-pink-100 text-pink-700 border-pink-300',
  purple: 'bg-purple-100 text-purple-700 border-purple-300',
  cyan: 'bg-cyan-100 text-cyan-700 border-cyan-300',
  orange: 'bg-orange-100 text-orange-700 border-orange-300',
}

export const DEFAULT_SETTINGS: NGBSettings = {
  theme: 'auto',
  listCurrentWindowFirst: true,
  confirmCloseWindowsTabs: true,
  warnOpenLotsTabs: true,
  enableOptimizations: false,
  showTabCountOnIcon: false,
  singleClickClose: true,
  alwaysShowCounts: false,
  ignoreSessionBuddy: false,
  ignoreNewTabs: false,
  ignorePinnedTabs: false,
  ignoreBrowserFeatureTabs: false,
  ignoreIncognito: true,
  askNameWhenSavingCollections: true,
  autoNameCollections: true,
  collectionDefaultColor: 'None',
  confirmDeleteCollections: true,
  confirmMoveFoldersLinks: true,
  confirmDeleteFoldersLinks: true,
  confirmSort: true,
  confirmUnify: true,
  confirmReplaceWithOpenTabs: true,
  confirmDeleteEvents: true,
  confirmDeleteWindowsTabs: true,
  keepEventsLast: 10,
  keepMaxEvents: 500,
  copyFormats: {
    title: true,
    titleUrl: true,
    markdown: true,
    bbcode: false,
    csv: true,
    json: true,
    html: true,
  },
  shareAnonymousStats: true,
}
