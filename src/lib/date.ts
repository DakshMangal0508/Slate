export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Computes the user's logical date (YYYY-MM-DD) honoring `dayStartHour`.
 * For example, if dayStartHour is 4, logging water at 01:30 AM still counts
 * toward the previous day's streak.
 */
export function getLogicalDate(
  date: Date = new Date(),
  dayStartHour = 4,
  dayStartMinute = 0
): string {
  const shifted = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    date.getHours() - dayStartHour,
    date.getMinutes() - dayStartMinute,
    date.getSeconds(),
    date.getMilliseconds()
  );
  return `${shifted.getFullYear()}-${pad2(shifted.getMonth() + 1)}-${pad2(shifted.getDate())}`;
}

export function parseLocalDate(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return new Date();
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? new Date() : dt;
}

export function addDays(dateStr: string, delta: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + delta);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
}

export function formatLongDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatShortDate(dateStr: string): string {
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatHumanDate(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return 'Today';
  if (dateStr === addDays(todayStr, -1)) return 'Yesterday';
  if (dateStr === addDays(todayStr, 1)) return 'Tomorrow';
  const dt = parseLocalDate(dateStr);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export const ALL_HOURS = Array.from({ length: 24 }, (_, h) => h);

export function formatHourLabel(hour: number): string {
  const h24 = ((Math.floor(hour) % 24) + 24) % 24;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:00 ${suffix}`;
}

export function formatMinutes(totalMin: number): string {
  const clamped = Math.round(Math.max(0, Math.min(24 * 60, totalMin)));
  const h24 = Math.floor(clamped / 60);
  const m = clamped % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return m === 0 ? `${h12} ${suffix}` : `${h12}:${pad2(m)} ${suffix}`;
}

export function formatTimeShort(isoString: string): string {
  const dt = new Date(isoString);
  return dt.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function getDayOfWeek(dateStr: string): number {
  return parseLocalDate(dateStr).getDay(); // 0=Sun..6=Sat
}

export function formatWater(ml: number, unit: 'ml' | 'oz'): string {
  if (unit === 'oz') {
    const oz = Math.round(ml / 29.5735);
    return `${oz} oz`;
  }
  return ml >= 1000 ? `${(ml / 1000).toFixed(ml % 100 === 0 ? 1 : 2)} L` : `${ml} ml`;
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
