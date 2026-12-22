export interface PlatformInfo {
  os: string;
  arch: string;
  runtime: 'tauri-v2' | 'web';
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: unknown;
  }
}

export function isTauri(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
}

export async function getPlatformInfo(): Promise<PlatformInfo> {
  if (isTauri()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke<PlatformInfo>('get_platform_info');
    } catch {
      return { os: 'desktop', arch: 'unknown', runtime: 'tauri-v2' };
    }
  }
  return {
    os: navigator.platform || 'browser',
    arch: 'web',
    runtime: 'web',
  };
}

export async function startDesktopOAuthLoopback(): Promise<{ port: number; redirectUrl: string }> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<{ port: number; redirectUrl: string }>('start_oauth_loopback');
}

export async function openExternalUrl(url: string): Promise<void> {
  if (isTauri()) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('open_external_url', { url });
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function listenDesktopOAuthCallback(
  handler: (status: string) => void
): Promise<() => void> {
  if (!isTauri()) return () => {};
  const { listen } = await import('@tauri-apps/api/event');
  const unlisten = await listen<{ status?: string }>('slate-oauth-callback', (event) => {
    if (event.payload?.status) handler(event.payload.status);
  });
  return unlisten;
}

export interface DesktopStatus {
  hotkey: string;
  hotkeyRegistered: boolean;
  closeToTray: boolean;
}

export type TrayAction = 'quick-capture' | 'start-focus' | 'today';

export async function getDesktopStatus(): Promise<DesktopStatus | null> {
  if (!isTauri()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<DesktopStatus>('get_desktop_status');
  } catch {
    return null;
  }
}

export async function setCloseToTray(enabled: boolean): Promise<void> {
  if (!isTauri()) return;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('set_close_to_tray', { enabled });
  } catch {
    // Ignore on older runtimes
  }
}

export async function listenDesktopTrayAction(
  handler: (action: TrayAction) => void
): Promise<() => void> {
  if (!isTauri()) return () => {};
  const { listen } = await import('@tauri-apps/api/event');
  const unlisten = await listen<{ action?: TrayAction }>('slate-tray-action', (event) => {
    const action = event.payload?.action;
    if (action === 'quick-capture' || action === 'start-focus' || action === 'today') {
      handler(action);
    }
  });
  return unlisten;
}

export async function sendDesktopNotification(title: string, body: string): Promise<void> {
  if (isTauri()) {
    try {
      const { isPermissionGranted, requestPermission, sendNotification } = await import(
        '@tauri-apps/plugin-notification'
      );
      let granted = await isPermissionGranted();
      if (!granted) {
        const permission = await requestPermission();
        granted = permission === 'granted';
      }
      if (granted) {
        sendNotification({ title, body });
      }
      return;
    } catch {
      // Fall back to Web Notification API if plugin unavailable
    }
  }
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
  } else if (Notification.permission === 'default') {
    const res = await Notification.requestPermission();
    if (res === 'granted') new Notification(title, { body });
  }
}
