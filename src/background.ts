chrome.action.onClicked.addListener(() => {
  const url = chrome.runtime.getURL('ngb-dashboard.html');
  chrome.tabs.create({ url });
});

const STORAGE_LIMIT = 8 * 1024 * 1024;

async function getStorageSize(): Promise<number> {
  const all = await chrome.storage.local.get(null);
  return new Blob([JSON.stringify(all)]).size;
}

async function cleanupSnapshots(): Promise<void> {
  const size = await getStorageSize();
  if (size < STORAGE_LIMIT) return;

  const result = await chrome.storage.local.get(['history_snapshots']);
  const history: unknown[] = (result.history_snapshots as unknown[]) || [];
  const trimmed = history.slice(0, 10);
  await chrome.storage.local.set({ history_snapshots: trimmed });
}

interface GroupInfo {
  group_id: number;
  title: string;
  color: string;
  collapsed: boolean;
}

interface WindowInfo {
  window_id: number;
  window_type: 'incognito' | 'normal';
  is_focused: boolean;
  groups: GroupInfo[];
  tabs: {
    tab_id: number;
    url: string;
    title: string;
    is_active: boolean;
    fav_icon: string | null;
    group_id?: number;
  }[];
}

async function updateLocalBrowserState(sessionType: string = 'live'): Promise<void> {
  try {
    const windows = await chrome.windows.getAll({ populate: true });
    if (windows.length === 0) return;

    const currentData: WindowInfo[] = await Promise.all(windows.map(async (win) => {
      const tabs = win.tabs || [];
      const groupIds = tabs.filter(t => t.groupId > 0).map(t => t.groupId);
      const uniqueIds = [...new Set(groupIds)];
      let groups: chrome.tabGroups.TabGroup[] = [];
      if (uniqueIds.length > 0) {
        try {
          groups = await Promise.all(uniqueIds.map(gid => chrome.tabGroups.get(gid)));
        } catch (e) {
          console.log('[NGB] tabGroups.get failed, groups will not show:', (e as Error).message);
        }
      }
      console.log('[NGB] Window', win.id, 'groups:', groups.length, 'uniqueIds:', uniqueIds);
      return {
        window_id: win.id || 0,
        window_type: win.incognito ? 'incognito' : 'normal' as const,
        is_focused: win.focused,
        groups: groups.map(g => ({
          group_id: g.id,
          title: g.title || '',
          color: g.color || 'grey',
          collapsed: g.collapsed,
        })),
        tabs: tabs.map(t => {
          const tab: {
            tab_id: number;
            url: string;
            title: string;
            is_active: boolean;
            fav_icon: string | null;
            group_id?: number;
          } = {
            tab_id: t.id || 0,
            url: t.url || '',
            title: t.title || '',
            is_active: t.active || false,
            fav_icon: t.favIconUrl || null,
          };
          if (t.groupId > 0) tab.group_id = t.groupId;
          return tab;
        }),
      };
    }));

    await chrome.storage.local.set({ live_state: currentData });

    if (sessionType === 'snapshot' || sessionType === 'browser_closed') {
      const result = await chrome.storage.local.get(['history_snapshots']);
      const history: unknown[] = (result.history_snapshots as unknown[]) || [];
      const ts = new Date();
      const tabsCount = windows.reduce((acc, w) => acc + (w.tabs?.length || 0), 0);
      const newSnapshot = {
        id: Date.now(),
        event_type: sessionType as 'snapshot' | 'browser_closed',
        timestamp: ts.toISOString(),
        tabs_count: tabsCount,
        data: currentData,
      };
      history.unshift(newSnapshot);
      if (history.length > 50) history.pop();
      await chrome.storage.local.set({ history_snapshots: history });
      await cleanupSnapshots();
    }
  } catch (e) {
    console.error('NGB Background Storage Error:', e);
  }
}

let debounceTimeout: ReturnType<typeof setTimeout> | null = null;
function triggerStateChange(type: string = 'live') {
  if (debounceTimeout) clearTimeout(debounceTimeout);
  debounceTimeout = setTimeout(() => updateLocalBrowserState(type), 500);
}

function setupAlarm(minutes: string) {
  chrome.alarms.clear('ngbPeriodicAlarm', () => {
    chrome.alarms.create('ngbPeriodicAlarm', { periodInMinutes: parseInt(minutes) });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['snapshotInterval'], (res: { [key: string]: unknown }) => {
    const interval = (res.snapshotInterval as number) || 60;
    chrome.storage.local.set({ snapshotInterval: interval });
    setupAlarm(String(interval));
  });
  triggerStateChange('snapshot');
});

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.snapshotInterval) {
    setupAlarm(String(changes.snapshotInterval.newValue));
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'ngbPeriodicAlarm') triggerStateChange('snapshot');
});

chrome.windows.onRemoved.addListener(async () => {
  const allWins = await chrome.windows.getAll();
  if (allWins.length === 0) await updateLocalBrowserState('browser_closed');
});

chrome.tabs.onRemoved.addListener(() => triggerStateChange());
chrome.tabs.onCreated.addListener(() => triggerStateChange());
chrome.tabs.onUpdated.addListener((_id, change) => { if (change.status === 'complete') triggerStateChange(); });
