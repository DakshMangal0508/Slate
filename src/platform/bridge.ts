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

export async function sendDesktopNotification(title: string, body: string): Promise<void> {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission === 'granted') {
    new Notification(title, { body });
  } else if (Notification.permission === 'default') {
    const res = await Notification.requestPermission();
    if (res === 'granted') new Notification(title, { body });
  }
}
