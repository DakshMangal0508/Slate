import {
  BookMarked,
  BookOpen,
  CalendarDays,
  Compass,
  Flame,
  Keyboard,
  LayoutGrid,
  MoonStar,
  MoreHorizontal,
  Play,
  Repeat,
  Settings,
  StickyNote,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { NavView } from '../types/planner';
import { MagneticButton, OriginAwareMenu } from './MicroInteractions';
import { SlateLogo } from './SlateLogo';

interface TopNavBarProps {
  activeView: NavView;
  onSelectView: (view: NavView) => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenQuickCapture: () => void;
  onOpenCloseDay: () => void;
  onOpenFocusTimer: () => void;
  onOpenSundayReset: () => void;
  onOpenShortcuts: () => void;
  onJumpToday: () => void;
  dayClosedStreak: number;
}

const NAV_ITEMS: Array<{ id: NavView; label: string; icon: typeof LayoutGrid }> = [
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'week', label: 'Week', icon: CalendarDays },
  { id: 'focus-map', label: '2027 Map', icon: Compass },
  { id: 'habits', label: 'Streaks', icon: Flame },
  { id: 'journal', label: 'Journal', icon: BookOpen },
  { id: 'shelf', label: 'Shelf', icon: BookMarked },
  { id: 'notes', label: 'Notes', icon: StickyNote },
  { id: 'templates', label: 'Flows', icon: Repeat },
];

/**
 * Multi-plane header:
 *  - Brand sits directly on the deep canvas (Plane 0) — zero extra box clutter.
 *  - Navigation floats high as a frosted smoked-glass OS dock (Plane 3).
 *  - Utility controls sit as distinct tactile buttons with lit Capture CTA.
 */
export function TopNavBar({
  activeView,
  onSelectView,
  soundEnabled,
  onToggleSound,
  onOpenQuickCapture,
  onOpenCloseDay,
  onOpenFocusTimer,
  onOpenSundayReset,
  onOpenShortcuts,
  onJumpToday,
  dayClosedStreak,
}: TopNavBarProps) {
  return (
    <header className="relative z-40 mx-auto flex w-full max-w-[1480px] shrink-0 flex-wrap items-center justify-between gap-4 px-5 pt-4 pb-3 lg:px-7">
      {/* Brand wordmark resting directly on Plane 0 canvas (no enclosing pill!) */}
      <button
        type="button"
        onClick={() => onSelectView('today')}
        className="group flex items-center gap-2.5 text-left transition active:scale-[0.98]"
      >
        <div
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-surface/85 backdrop-blur-md transition group-hover:scale-105"
          style={{
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,0.22), 0 8px 20px -8px rgb(var(--glow-rgb) / 0.5)',
          }}
        >
          <SlateLogo size={22} motionMode="hover" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="font-display text-[19px] font-bold tracking-tight text-text">
            Slate
          </span>
          <span className="tabular inline-flex items-center gap-0.5 rounded-full bg-accent-soft/90 px-1.5 py-0.5 text-[10px] font-bold text-accent backdrop-blur-md">
            <Flame className="h-2.5 w-2.5" /> {dayClosedStreak}d
          </span>
        </div>
      </button>

      {/* Center Plane 3 Floating OS Dock */}
      <nav
        className="floating-dock flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full p-1.5"
        aria-label="Primary navigation"
      >
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectView(id)}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active ? 'text-accent-fg' : 'text-muted hover:text-text'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="top-nav-active-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-accent"
                  style={{
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.35), 0 6px 16px -4px rgb(var(--glow-rgb) / 0.65)',
                  }}
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Right utility group: subtle tactile controls + elevated Capture primary CTA */}
      <div className="flex items-center gap-2">
        <div className="floating-dock flex items-center gap-0.5 rounded-full p-1">
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute UI sounds' : 'Enable subtle UI sounds'}
            aria-label={soundEnabled ? 'Mute UI sounds' : 'Enable subtle UI sounds'}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-text"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-accent" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => onSelectView('settings')}
            title="Settings, Themes & Sync"
            aria-label="Open Settings"
            className={`flex h-7 w-7 items-center justify-center rounded-full transition active:scale-95 ${
              activeView === 'settings'
                ? 'bg-accent text-accent-fg shadow-sm'
                : 'text-muted hover:bg-surface-2 hover:text-text'
            }`}
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          <OriginAwareMenu
            align="right"
            trigger={
              <button
                type="button"
                title="Quick actions"
                aria-label="Quick actions"
                className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition hover:bg-surface-2 hover:text-text active:scale-95"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            }
            items={[
              { label: 'Start Focus Timer', icon: <Play className="h-3.5 w-3.5 fill-current text-accent" />, onClick: onOpenFocusTimer },
              { label: 'Sunday Reset', icon: <Sun className="h-3.5 w-3.5 text-warn" />, onClick: onOpenSundayReset },
              { label: 'Jump to Today', icon: <CalendarDays className="h-3.5 w-3.5 text-accent" />, onClick: onJumpToday },
              { label: 'Close Day', icon: <MoonStar className="h-3.5 w-3.5 text-water" />, onClick: onOpenCloseDay },
              { label: 'Quick Capture', icon: <Zap className="h-3.5 w-3.5 text-accent" />, hint: '⌘K', onClick: onOpenQuickCapture },
              { label: 'Keyboard shortcuts', icon: <Keyboard className="h-3.5 w-3.5 text-muted" />, hint: '?', onClick: onOpenShortcuts },
              { label: 'Settings', icon: <Settings className="h-3.5 w-3.5 text-muted" />, onClick: () => onSelectView('settings') },
            ]}
          />
        </div>

        <MagneticButton
          onClick={onOpenQuickCapture}
          strength={0.22}
          className="btn-primary rounded-full px-3.5 py-2 text-xs"
        >
          <Zap className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Capture</span>
          <kbd className="hidden rounded bg-black/20 px-1 py-0.5 font-mono text-[9px] lg:inline">
            ⌘K
          </kbd>
        </MagneticButton>
      </div>
    </header>
  );
}
