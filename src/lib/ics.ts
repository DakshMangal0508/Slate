import type { ExternalCalendarEvent } from '../types/planner';
import { createId, pad2 } from './date';

function unfoldIcs(text: string): string {
  return text.replace(/\r?\n[ \t]/g, '');
}

function unescapeText(val: string): string {
  return val
    .replace(/\\n/g, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function parseDate(raw: string): { dt: Date; isAllDay: boolean } | null {
  const clean = raw.trim();
  if (/^\d{8}$/.test(clean)) {
    const y = Number(clean.slice(0, 4));
    const m = Number(clean.slice(4, 6));
    const d = Number(clean.slice(6, 8));
    const dt = new Date(y, m - 1, d, 0, 0, 0);
    return Number.isNaN(dt.getTime()) ? null : { dt, isAllDay: true };
  }
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!match) return null;
  const [, y, m, d, hh, mm, ss, z] = match;
  const dt = z
    ? new Date(`${y}-${m}-${d}T${hh}:${mm}:${ss}Z`)
    : new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
  return Number.isNaN(dt.getTime()) ? null : { dt, isAllDay: false };
}

/**
 * Client-side .ics file parser so users can import exported Google Calendar .ics files
 * immediately even while offline / in guest mode.
 */
export function parseLocalIcsFile(
  icsText: string,
  connectionId: string,
  color = '#38BDF8'
): ExternalCalendarEvent[] {
  const blocks = unfoldIcs(icsText).split('BEGIN:VEVENT').slice(1);
  const events: ExternalCalendarEvent[] = [];

  for (const block of blocks) {
    const endIdx = block.indexOf('END:VEVENT');
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    let uid = '';
    let title = 'Calendar event';
    let dtStart = '';
    let dtEnd = '';
    let status = 'confirmed';

    for (const line of body.split(/\r?\n/)) {
      const colon = line.indexOf(':');
      if (colon < 0) continue;
      const key = line.slice(0, colon).split(';')[0].toUpperCase();
      const val = line.slice(colon + 1);
      if (key === 'UID') uid = val.trim();
      else if (key === 'SUMMARY') title = unescapeText(val) || 'Calendar event';
      else if (key === 'DTSTART') dtStart = val.trim();
      else if (key === 'DTEND') dtEnd = val.trim();
      else if (key === 'STATUS') status = val.trim().toLowerCase();
    }

    if (status === 'cancelled' || !dtStart) continue;
    const start = parseDate(dtStart);
    if (!start) continue;
    const end = dtEnd ? parseDate(dtEnd) : null;
    const endDt =
      end && end.dt.getTime() > start.dt.getTime()
        ? end.dt
        : new Date(start.dt.getTime() + (start.isAllDay ? 86400_000 : 3600_000));

    const localDate = `${start.dt.getFullYear()}-${pad2(start.dt.getMonth() + 1)}-${pad2(
      start.dt.getDate()
    )}`;
    const startMin = start.isAllDay ? 0 : start.dt.getHours() * 60 + start.dt.getMinutes();
    const durationMin = start.isAllDay
      ? 30
      : Math.max(15, Math.round((endDt.getTime() - start.dt.getTime()) / 60_000));

    events.push({
      id: uid ? `${connectionId}:${uid}` : `${connectionId}:${createId()}`,
      connectionId,
      title,
      localDate,
      startAt: start.dt.toISOString(),
      endAt: endDt.toISOString(),
      startMin,
      durationMin,
      isAllDay: start.isAllDay,
      color,
    });
  }

  return events;
}
