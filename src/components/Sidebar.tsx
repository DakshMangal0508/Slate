import {
  BookOpen,
  CalendarClock,
  Flame,
  LayoutGrid,
  Palette,
  Repeat,
  Settings,
  StickyNote,
  Zap,
} from 'lucide-react';
import { THEMES, type ThemeId } from '../lib/themes';
import type { DayPillarStatus, NavView, StreakSummary } from '../types/planner';
import { ProgressRing } from './ProgressRing';

interface SidebarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  pillars: DayPillarStatus;
  dayClosedStreak: StreakSummary | undefined;
  activeTheme: ThemeId;
  onChangeTheme: (themeId: ThemeId) => void;
  onOpenQuickCapture: () => void;
  supabaseConfigured: boolean;
  outboxCount: number;
  runtimeLabel: string;
}

const NAV_ITEMS: Array<{ id: NavView; label: string; icon: typeof CalendarClock }> = [
  { id: 'today', label: 'Today', icon: CalendarClock },
  { id: 'habits', label: 'Habits & Streaks', icon: Flame },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'notes', label: 'Quick Notes', icon: StickyNote },
  { id: 'templates', label: 'Templates', icon: Repeat },
  { id: 'settings', label: 'Settings & Sync', icon: Settings },
];

export function Sidebar({
  activeView,
  onSelectView,
  pillars,
  dayClosedStreak,
  activeTheme,
  onChangeTheme,
  onOpenQuickCapture,
  supabaseConfigured,
  outboxCount,
  runtimeLabel,
}: SidebarProps) {
  const ringPercent = (pillars.pillarsCompleted / 4) * 100;

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-surface/85 px-3.5 py-4">
      {/* Brand */}
      <div className="mb-5 flex items-center gap-2.5 px-1.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-accent-fg shadow-card">
          <LayoutGrid className="h-4 w-4" />
        </div>
        <div>
          <div className="font-serif text-lg font-semibold leading-none tracking-tight">
            Slate
          </div>
          <div className="mt-0.5 text-[11px] text-muted">{runtimeLabel} · local-first</div>
        </div>
      </div>

      {/* Quick capture trigger */}
      <button
        type="button"
        onClick={onOpenQuickCapture}
        className="mb-4 flex w-full items-center justify-between rounded-xl border border-border bg-bg px-3 py-2 text-xs text-muted transition hover:border-accent/50 hover:text-text"
      >
        <span className="flex items-center gap-2">
          <Zap className="h-3.5 w-3.5 text-accent" />
          Quick capture
        </span>
        <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px]">
          Ctrl+K
        </kbd>
      </button>

      {/* Navigation */}
      <nav className="flex-1 space-y-1">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectView(id)}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition ${
                active
                  ? 'bg-accent-soft text-accent'
                  : 'text-muted hover:bg-surface-2 hover:text-text'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Day Closed Combo Ring card */}
      <div className="mb-3 rounded-2xl border border-border bg-bg p-3">
        <div className="flex items-center gap-3">
          <ProgressRing
            percent={ringPercent}
            size={48}
            strokeWidth={5}
            colorClass={pillars.isDayClosedQualified ? 'text-success' : 'text-accent'}
          >
            <span className="text-xs font-semibold">{pillars.pillarsCompleted}/4</span>
          </ProgressRing>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-text">Day Closed Ring</div>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
              <Flame className="h-3 w-3 text-accent" />
              <span>{dayClosedStreak?.current ?? 0}d streak</span>
            </div>
          </div>
        </div>
        <div className="mt-2.5 grid grid-cols-4 gap-1 text-[10px]">
          <span
            className={`rounded-md px-1 py-0.5 text-center font-medium ${
              pillars.topThreeDone ? 'bg-success/15 text-success' : 'bg-surface-2 text-muted'
            }`}
          >
            Top 3
          </span>
          <span
            className={`rounded-md px-1 py-0.5 text-center font-medium ${
              pillars.hydrationDone ? 'bg-water/15 text-water' : 'bg-surface-2 text-muted'
            }`}
          >
            H₂O
          </span>
          <span
            className={`rounded-md px-1 py-0.5 text-center font-medium ${
              pillars.habitsDone ? 'bg-success/15 text-success' : 'bg-surface-2 text-muted'
            }`}
          >
            Habits
          </span>
          <span
            className={`rounded-md px-1 py-0.5 text-center font-medium ${
              pillars.reflectionDone ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted'
            }`}
          >
            Close
          </span>
        </div>
      </div>

      {/* Quick Theme Swatches */}
      <div className="mb-3 rounded-2xl border border-border bg-bg p-2.5">
        <div className="mb-2 flex items-center justify-between px-0.5">
          <span className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
            <Palette className="h-3 w-3" /> Theme
          </span>
          <button
            type="button"
            onClick={() => onSelectView('settings')}
            className="text-[10px] font-medium text-accent hover:underline"
          >
            Gallery
          </button>
        </div>
        <div className="flex items-center justify-between gap-1.5">
          {THEMES.map((theme) => {
            const selected = activeTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                title={theme.name}
                onClick={() => onChangeTheme(theme.id)}
                className={`h-6 w-6 rounded-full border-2 transition hover:scale-110 ${
                  selected ? 'border-accent ring-2 ring-accent/25' : 'border-border'
                }`}
                style={{
                  background: `linear-gradient(135deg, ${theme.swatches[0]} 50%, ${theme.swatches[2]} 50%)`,
                }}
                aria-label={`Switch to ${theme.name} theme`}
              />
            );
          })}
        </div>
      </div>

      {/* Sync status pill */}
      <button
        type="button"
        onClick={() => onSelectView('settings')}
        className="flex items-center justify-between rounded-xl px-2 py-1.5 text-[11px] text-muted transition hover:bg-surface-2"
      >
        <span className="flex items-center gap-1.5">
          <span
            className={`h-2 w-2 rounded-full ${
              supabaseConfigured ? 'bg-success' : 'bg-warn'
            }`}
          />
          {supabaseConfigured ? 'Supabase ready' : 'Local demo mode'}
        </span>
        {outboxCount > 0 && (
          <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px]">
            {outboxCount} queued
          </span>
        )}
      </button>
    </aside>
  );
}
