import { FALLBACK_ICON, GROUP_COLOR_MAP } from './defaults'

export function applyTheme(theme: string) {
  if (theme === 'auto') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    document.documentElement.dataset.theme = prefersDark ? 'dark' : 'lemonade'
  } else {
    document.documentElement.dataset.theme = theme
  }
}

export function getFaviconUrl(pageUrl: string): string {
  if (!pageUrl || pageUrl.startsWith('chrome://') || pageUrl.startsWith('edge://') || pageUrl.startsWith('about:')) {
    return FALLBACK_ICON
  }
  try {
    const url = new URL(chrome.runtime.getURL('/_favicon/'))
    url.searchParams.set('pageUrl', pageUrl)
    url.searchParams.set('size', '32')
    return url.toString()
  } catch {
    return FALLBACK_ICON
  }
}

export function groupColorStyle(color: string): string {
  return GROUP_COLOR_MAP[color] || GROUP_COLOR_MAP.grey
}
