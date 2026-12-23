import { AnimatePresence, motion } from 'motion/react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AuthScreen } from './components/AuthScreen';
import { CloseDayModal } from './components/CloseDayModal';
import { FocusTimerOverlay } from './components/FocusTimerOverlay';
import { SkeletonHandoff } from './components/MicroInteractions';
import { OnboardingFlow } from './components/OnboardingFlow';
import { QuickCaptureModal } from './components/QuickCaptureModal';
import { ShaderBackdrop } from './components/ShaderBackdrop';
import { ShortcutsModal } from './components/ShortcutsModal';
import { SundayResetModal } from './components/SundayResetModal';
import { TodayView } from './components/TodayView';
import { TopNavBar } from './components/TopNavBar';
import { createId, getLogicalDate } from './lib/date';
import { parseLocalIcsFile } from './lib/ics';
import { playSound } from './lib/sounds';
import {
  buildEmptyState,
  buildSeedState,
  clearStoredState,
  loadState,
  saveState,
} from './lib/storage';
import { computeAllStreaks, getDayPillarStatus } from './lib/streaks';
import { getSupabaseClient, isSupabaseConfigured } from './lib/supabase';
import {
  type GoogleCalendarOption,
  invokeAppleCalendarSync,
  invokeCalendarSync,
  invokeDeleteAccount,
  invokeGoogleCalendarOAuth,
  invokeOutlookCalendarOAuth,
  pullAllRemoteState,
  pullCalendarData,
  pushAllLocalState,
  pushRemoteProfile,
  subscribeToUserChanges,
} from './lib/sync';

const WeekView = lazy(() =>
  import('./components/WeekView').then((m) => ({ default: m.WeekView }))
);
const FocusMapView = lazy(() =>
  import('./components/FocusMapView').then((m) => ({ default: m.FocusMapView }))
);
const HabitsStreaksView = lazy(() =>
  import('./components/HabitsStreaksView').then((m) => ({ default: m.HabitsStreaksView }))
);
const JournalView = lazy(() =>
  import('./components/JournalView').then((m) => ({ default: m.JournalView }))
);
const NotesView = lazy(() =>
  import('./components/NotesView').then((m) => ({ default: m.NotesView }))
);
const BookshelfView = lazy(() =>
  import('./components/BookshelfView').then((m) => ({ default: m.BookshelfView }))
);
const TemplatesView = lazy(() =>
  import('./components/TemplatesView').then((m) => ({ default: m.TemplatesView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const LegalPage = lazy(() =>
  import('./components/LegalPage').then((m) => ({ default: m.LegalPage }))
);

function parseLegalPath(pathname: string): 'privacy' | 'terms' | 'contact' | null {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/privacy' || clean === '/privacy-policy') return 'privacy';
  if (clean === '/terms' || clean === '/terms-of-service') return 'terms';
  if (clean === '/contact' || clean === '/about' || clean === '/author') return 'contact';
  return null;
}
import { applyTheme, getThemeDef, runWithThemeTransition } from './lib/themes';
import { applyFontPairing } from './lib/fonts';
import {
  getPlatformInfo,
  isTauri,
  listenDesktopOAuthCallback,
  listenDesktopTrayAction,
  openExternalUrl,
  sendDesktopNotification,
  setCloseToTray,
  startDesktopOAuthLoopback,
  type PlatformInfo,
} from './platform/bridge';
import type {
  AuthUser,
  Book,
  BookStatus,
  DailyJournal,
  DayTemplate,
  FocusGoal,
  Habit,
  HabitScheduleType,
  NavView,
  PlannerState,
  Priority,
  Profile,
  RecurringRule,
  TimeBlock,
} from './types/planner';

function enqueue(
  state: PlannerState,
  table: string,
  recordId: string,
  op: 'upsert' | 'delete',
  payload: Record<string, unknown>
): PlannerState['outbox'] {
  if (!isSupabaseConfigured) return state.outbox;
  return [
    ...state.outbox,
    {
      id: createId(),
      table,
      recordId,
      op,
      payload,
      createdAt: new Date().toISOString(),
    },
  ];
}

export function App() {
  const [state, setState] = useState<PlannerState>(() => loadState());
  const [nowClock, setNowClock] = useState(() => new Date());
  const logicalToday = useMemo(
    () =>
      getLogicalDate(
        nowClock,
        state.profile.dayStartHour,
        state.profile.dayStartMinute ?? 0
      ),
    [nowClock, state.profile.dayStartHour, state.profile.dayStartMinute]
  );
  const [selectedDate, setSelectedDate] = useState(logicalToday);
  const [activeView, setActiveView] = useState<NavView>('today');
  const [closeDayOpen, setCloseDayOpen] = useState(false);
  const [sundayResetOpen, setSundayResetOpen] = useState(false);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [showAuthScreen, setShowAuthScreen] = useState(() => !state.authUser);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [legalPage, setLegalPage] = useState<'privacy' | 'terms' | 'contact' | null>(() =>
    parseLegalPath(window.location.pathname)
  );
  const [focusSession, setFocusSession] = useState<{
    open: boolean;
    minimized: boolean;
    title: string;
    blockId?: string;
    minutes: number;
  }>({ open: false, minimized: false, title: 'Deep Work Sprint', minutes: 25 });
  const [toast, setToast] = useState<{ id: number; msg: string; undo?: () => void } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const applyingRemoteRef = useRef(false);
  const applyingRemoteTimerRef = useRef<number | null>(null);
  const hasHydratedRemoteRef = useRef(false);
  const stateRef = useRef(state);
  const pendingExternalDeleteTimersRef = useRef<Map<string, number>>(new Map());

  const scheduleApplyingRemoteClear = () => {
    if (applyingRemoteTimerRef.current) window.clearTimeout(applyingRemoteTimerRef.current);
    applyingRemoteTimerRef.current = window.setTimeout(() => {
      applyingRemoteRef.current = false;
      applyingRemoteTimerRef.current = null;
    }, 200);
  };

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const refreshClock = () => setNowClock(new Date());
    const id = window.setInterval(refreshClock, 60_000);
    document.addEventListener('visibilitychange', refreshClock);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', refreshClock);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (applyingRemoteTimerRef.current) window.clearTimeout(applyingRemoteTimerRef.current);
      pendingExternalDeleteTimersRef.current.forEach((t) => window.clearTimeout(t));
      pendingExternalDeleteTimersRef.current.clear();
    };
  }, []);
  const [platformInfo, setPlatformInfo] = useState<PlatformInfo>({
    os: 'web',
    arch: 'browser',
    runtime: 'web',
  });
  const [closeToTrayPref, setCloseToTrayPref] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('slate_close_to_tray');
      return raw === null ? true : raw === 'true';
    } catch {
      return true;
    }
  });
  const [blockRemindersPref, setBlockRemindersPref] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('slate_block_reminders');
      return raw === null ? true : raw === 'true';
    } catch {
      return true;
    }
  });
  const notifiedBlockIdsRef = useRef<Set<string>>(new Set());

  const handleToggleCloseToTray = (enabled: boolean) => {
    setCloseToTrayPref(enabled);
    try {
      localStorage.setItem('slate_close_to_tray', String(enabled));
    } catch {
      // Ignore storage quota errors
    }
    void setCloseToTray(enabled);
  };

  const handleToggleBlockReminders = (enabled: boolean) => {
    setBlockRemindersPref(enabled);
    try {
      localStorage.setItem('slate_block_reminders', String(enabled));
    } catch {
      // Ignore storage quota errors
    }
  };

  useEffect(() => {
    if (!isTauri()) return;
    void setCloseToTray(closeToTrayPref);
  }, [closeToTrayPref]);

  // Handle system tray menu & global hotkey (Ctrl+Shift+Space) actions on desktop
  useEffect(() => {
    if (!isTauri()) return;
    let dispose: (() => void) | undefined;
    listenDesktopTrayAction((action) => {
      if (!stateRef.current.authUser) return;
      if (legalPage) setLegalPage(null);
      if (action === 'quick-capture') {
        setQuickCaptureOpen(true);
      } else if (action === 'start-focus') {
        setFocusSession({
          open: true,
          minimized: false,
          title: 'Deep Work Sprint',
          minutes: 25,
        });
      } else if (action === 'today') {
        setSelectedDate(
          getLogicalDate(
            new Date(),
            stateRef.current.profile.dayStartHour,
            stateRef.current.profile.dayStartMinute ?? 0
          )
        );
        setActiveView('today');
      }
    }).then((unlisten) => {
      dispose = unlisten;
    });
    return () => {
      dispose?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [legalPage]);

  // Notify 5 minutes before upcoming time blocks on today's schedule
  useEffect(() => {
    if (!blockRemindersPref || showAuthScreen || showOnboarding) return;
    const checkUpcoming = () => {
      const now = new Date();
      const todayStr = getLogicalDate(
        now,
        stateRef.current.profile.dayStartHour,
        stateRef.current.profile.dayStartMinute ?? 0
      );
      const nowMin = now.getHours() * 60 + now.getMinutes();
      for (const blk of stateRef.current.timeBlocks) {
        if (blk.deletedAt || blk.isCompleted) continue;
        if (blk.localDate !== todayStr) continue;
        const delta = blk.startMin - nowMin;
        if (delta >= 1 && delta <= 5 && !notifiedBlockIdsRef.current.has(blk.id)) {
          notifiedBlockIdsRef.current.add(blk.id);
          void sendDesktopNotification(
            'Starting soon',
            `${blk.title} starts in ${delta} min`
          );
        }
      }
    };
    checkUpcoming();
    const id = window.setInterval(checkUpcoming, 30_000);
    return () => window.clearInterval(id);
  }, [blockRemindersPref, showAuthScreen, showOnboarding]);

  const themeDef = useMemo(
    () => getThemeDef(state.profile.theme),
    [state.profile.theme]
  );

  const showToast = (msg: string, undo?: () => void) => {
    const id = Date.now() + Math.random();
    setToast({ id, msg, undo });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, undo ? 4500 : 2200);
  };

  useEffect(() => {
    applyTheme(state.profile.theme);
  }, [state.profile.theme]);

  useEffect(() => {
    applyFontPairing(state.profile.fontPairing);
  }, [state.profile.fontPairing]);

  // Apply live glass card opacity slider token
  useEffect(() => {
    document.documentElement.style.setProperty(
      '--glass-alpha',
      String(state.profile.glassOpacity ?? 0.38)
    );
  }, [state.profile.glassOpacity]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveState(state);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    getPlatformInfo().then(setPlatformInfo);
  }, []);

  useEffect(() => {
    const onPopState = () => setLegalPage(parseLegalPath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openLegalPage = (page: 'privacy' | 'terms' | 'contact') => {
    const nextPath =
      page === 'privacy' ? '/privacy' : page === 'terms' ? '/terms' : '/contact';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setLegalPage(page);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const closeLegalPage = () => {
    if (parseLegalPath(window.location.pathname)) {
      window.history.pushState({}, '', '/');
    }
    setLegalPage(null);
  };

  // Handle Google Calendar OAuth2 redirect callback (?calendar=connected|cancelled|error)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const calStatus = params.get('calendar');
    if (!calStatus) return;
    if (calStatus === 'connected') {
      snd('streak');
      setActiveView('settings');
      showToast('Google Calendar connected');
    } else if (calStatus === 'cancelled') {
      showToast('Google Calendar sign-in cancelled');
    } else if (calStatus === 'error') {
      showToast('Could not connect Google Calendar');
    } else if (calStatus === 'outlook-connected') {
      snd('streak');
      setActiveView('settings');
      showToast('Microsoft Outlook connected');
    } else if (calStatus === 'outlook-cancelled') {
      showToast('Microsoft Outlook sign-in cancelled');
    } else if (calStatus === 'outlook-error') {
      showToast('Could not connect Microsoft Outlook');
    }
    params.delete('calendar');
    const clean = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${clean ? `?${clean}` : ''}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle desktop Tauri system-browser OAuth loopback callbacks
  useEffect(() => {
    if (!isTauri()) return;
    let dispose: (() => void) | undefined;
    listenDesktopOAuthCallback((calStatus) => {
      if (calStatus === 'connected') {
        snd('streak');
        setActiveView('settings');
        showToast('Google Calendar connected');
      } else if (calStatus === 'cancelled') {
        showToast('Google Calendar sign-in cancelled');
      } else if (calStatus === 'error') {
        showToast('Could not connect Google Calendar');
      } else if (calStatus === 'outlook-connected') {
        snd('streak');
        setActiveView('settings');
        showToast('Microsoft Outlook connected');
      } else if (calStatus === 'outlook-cancelled') {
        showToast('Microsoft Outlook sign-in cancelled');
      } else if (calStatus === 'outlook-error') {
        showToast('Could not connect Microsoft Outlook');
      }
      const userId = stateRef.current.authUser?.id;
      if (userId && stateRef.current.authUser?.mode === 'supabase') {
        pullCalendarData(userId)
          .then((cal) => {
            setState((prev) => ({
              ...prev,
              calendarConnections: cal.connections,
              externalEvents: cal.events,
            }));
          })
          .catch(() => {});
      }
    }).then((unlisten) => {
      dispose = unlisten;
    });
    return () => {
      dispose?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Restore active Supabase cloud session and hydrate full remote state on mount
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    let active = true;
    client.auth.getSession().then(async ({ data }) => {
      const sessionUser = data.session?.user;
      if (!active || !sessionUser) return;
      const fallbackUser: AuthUser = {
        id: sessionUser.id,
        email: sessionUser.email ?? '',
        displayName:
          (sessionUser.user_metadata?.full_name as string | undefined) ||
          sessionUser.email?.split('@')[0] ||
          'User',
        mode: 'supabase',
        createdAt: sessionUser.created_at ?? new Date().toISOString(),
      };
      const base = buildEmptyState(fallbackUser);
      const remote = await pullAllRemoteState(sessionUser.id, base);
      if (!active) return;
      if (!remote) {
        showToast('Could not refresh cloud data — showing local copy');
        return;
      }
      applyingRemoteRef.current = true;
      hasHydratedRemoteRef.current = true;
      const displayName = remote.profile?.displayName || fallbackUser.displayName;
      setState({
        ...base,
        ...remote,
        authUser: { ...fallbackUser, displayName },
        profile: {
          ...base.profile,
          ...(remote.profile ?? {}),
          id: sessionUser.id,
          displayName,
        },
        outbox: [],
      });
      setShowAuthScreen(false);
      if (remote.profile && remote.profile.hasCompletedOnboarding === false) {
        setShowOnboarding(true);
      }
      scheduleApplyingRemoteClear();
    }).catch(() => {});
    const { data: authSub } = client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        setShowAuthScreen(false);
        setActiveView('settings');
        showToast('Recovery link verified — open Manage account to set a new password');
      }
    });
    return () => {
      active = false;
      authSub.subscription.unsubscribe();
    };
  }, []);

  // Realtime cross-device updates (desktop <-> mobile)
  useEffect(() => {
    if (state.authUser?.mode !== 'supabase') return;
    const userId = state.authUser.id;
    let pullTimer: number | null = null;
    const unsubscribe = subscribeToUserChanges(userId, () => {
      if (pullTimer) window.clearTimeout(pullTimer);
      pullTimer = window.setTimeout(async () => {
        const remote = await pullAllRemoteState(userId, stateRef.current);
        if (!remote) return;
        applyingRemoteRef.current = true;
        setState((prev) => ({
          ...prev,
          ...remote,
          authUser: prev.authUser,
          outbox: [],
        }));
        scheduleApplyingRemoteClear();
      }, 500);
    });
    return () => {
      if (pullTimer) window.clearTimeout(pullTimer);
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.authUser?.id, state.authUser?.mode]);

  // Debounced auto-push to Supabase after local edits (skipped during remote hydrate)
  useEffect(() => {
    if (state.authUser?.mode !== 'supabase') return;
    if (!hasHydratedRemoteRef.current || applyingRemoteRef.current) return;
    const userId = state.authUser.id;
    const timer = window.setTimeout(() => {
      pushAllLocalState(userId, state).catch(() => {});
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    const viewByDigit: Record<string, NavView> = {
      '1': 'today',
      '2': 'week',
      '3': 'focus-map',
      '4': 'habits',
      '5': 'journal',
      '6': 'shelf',
      '7': 'notes',
      '8': 'templates',
      '9': 'settings',
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuickCaptureOpen(false);
        setCloseDayOpen(false);
        setSundayResetOpen(false);
        setShortcutsOpen(false);
        return;
      }
      if (showAuthScreen || showOnboarding || legalPage) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickCaptureOpen((open) => !open);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((open) => !open);
      } else if (viewByDigit[e.key]) {
        e.preventDefault();
        setActiveView(viewByDigit[e.key]);
      } else if (e.key.toLowerCase() === 't') {
        setSelectedDate(logicalToday);
        setActiveView('today');
      } else if (e.key.toLowerCase() === 'f') {
        setFocusSession({
          open: true,
          minimized: false,
          title: 'Deep Work Sprint',
          minutes: 25,
        });
      } else if (e.key.toLowerCase() === 'c') {
        setCloseDayOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [logicalToday, showAuthScreen, showOnboarding, legalPage]);

  const streaks = useMemo(
    () => computeAllStreaks(state, logicalToday),
    // Only recalculate when streak-relevant slices change, ignoring theme/shader/UI edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.tasks,
      state.waterLogs,
      state.habits,
      state.habitLogs,
      state.journals,
      state.timeBlocks,
      state.profile.waterGoalMl,
      state.profile.streakFreezeBalance,
      logicalToday,
    ]
  );
  const dayClosedStreak = streaks.find((s) => s.key === 'day_closed');
  const hydrationStreak = streaks.find((s) => s.key === 'hydration')?.current ?? 0;

  const pillars = useMemo(
    () => getDayPillarStatus(state, selectedDate),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.tasks,
      state.waterLogs,
      state.habits,
      state.habitLogs,
      state.journals,
      state.timeBlocks,
      state.profile.waterGoalMl,
      selectedDate,
    ]
  );

  const snd = (kind: Parameters<typeof playSound>[0]) =>
    playSound(kind, state.profile.soundEnabled);

  // Handlers
  const updateProfile = (patch: Partial<Profile>) => {
    const updatedAt = new Date().toISOString();
    const isThemeChange = Boolean(patch.theme && patch.theme !== stateRef.current.profile.theme);
    if (patch.theme) snd('switch');
    if (state.authUser?.mode === 'supabase') {
      pushRemoteProfile(state.authUser.id, patch).catch(() => {});
    }
    const applyUpdate = () => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch, updatedAt },
        outbox: enqueue(prev, 'profiles', prev.profile.id, 'upsert', { ...patch, updatedAt }),
      }));
    };
    if (isThemeChange && patch.theme) {
      runWithThemeTransition(patch.theme, () => {
        flushSync(applyUpdate);
      });
    } else {
      applyUpdate();
    }
  };

  const addTask = (
    title: string,
    priority: Priority,
    isTopThree: boolean,
    estMin?: number,
    dateOverride?: string
  ) => {
    const now = new Date().toISOString();
    const targetDate = dateOverride ?? selectedDate;
    snd('tick');
    setState((prev) => {
      const topCount = prev.tasks.filter(
        (t) => !t.deletedAt && t.scheduledDate === targetDate && t.isTopThree
      ).length;
      const shouldBeTop = isTopThree && topCount < 3;
      const task = {
        id: createId(),
        title,
        scheduledDate: targetDate,
        isTopThree: shouldBeTop,
        priority: shouldBeTop ? 'top' : priority,
        status: 'todo' as const,
        estimatedMinutes: estMin ?? 30,
        subtasks: [],
        tags: [],
        position: prev.tasks.length,
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...prev,
        tasks: [...prev.tasks, task],
        outbox: enqueue(prev, 'tasks', task.id, 'upsert', task),
      };
    });
    showToast('Added task');
  };

  const toggleTask = (id: string) => {
    const now = new Date().toISOString();
    const existing = state.tasks.find((t) => t.id === id);
    if (existing?.status !== 'done') snd('complete');
    else snd('tick');
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              status: t.status === 'done' ? 'todo' : 'done',
              completedAt: t.status === 'done' ? undefined : now,
              updatedAt: now,
            }
          : t
      ),
      outbox: enqueue(prev, 'tasks', id, 'upsert', { updatedAt: now }),
    }));
  };

  const toggleTopThree = (id: string) => {
    const now = new Date().toISOString();
    const target = state.tasks.find((t) => t.id === id);
    if (!target) return;
    const count = state.tasks.filter(
      (t) => !t.deletedAt && t.scheduledDate === target.scheduledDate && t.isTopThree
    ).length;
    if (!target.isTopThree && count >= 3) {
      showToast('Top 3 is full (max 3 tasks)');
      return;
    }
    snd('tick');
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id ? { ...t, isTopThree: !t.isTopThree, updatedAt: now } : t
      ),
    }));
  };

  const deleteTask = (id: string) => {
    const now = new Date().toISOString();
    const target = state.tasks.find((t) => t.id === id);
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, deletedAt: now } : t)),
    }));
    showToast(
      target ? `Deleted "${target.title.slice(0, 28)}"` : 'Task deleted',
      () => {
        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === id ? { ...t, deletedAt: undefined, updatedAt: new Date().toISOString() } : t
          ),
        }));
      }
    );
  };

  const addSubtask = (taskId: string, title: string) => {
    const now = new Date().toISOString();
    snd('tick');
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: [...(t.subtasks ?? []), { id: createId(), title, done: false }],
              updatedAt: now,
            }
          : t
      ),
    }));
  };

  const toggleSubtask = (taskId: string, subtaskId: string) => {
    const now = new Date().toISOString();
    snd('tick');
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: (t.subtasks ?? []).map((st) =>
                st.id === subtaskId ? { ...st, done: !st.done } : st
              ),
              updatedAt: now,
            }
          : t
      ),
    }));
  };

  const deleteSubtask = (taskId: string, subtaskId: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: (t.subtasks ?? []).filter((st) => st.id !== subtaskId),
              updatedAt: now,
            }
          : t
      ),
    }));
  };

  const addTaskTag = (taskId: string, tag: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const current = t.tags ?? [];
        if (current.includes(tag)) return t;
        return { ...t, tags: [...current, tag], updatedAt: now };
      }),
    }));
  };

  const removeTaskTag = (taskId: string, tag: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? { ...t, tags: (t.tags ?? []).filter((x) => x !== tag), updatedAt: now }
          : t
      ),
    }));
  };

  const reorderTasks = (orderedIds: string[]) => {
    const now = new Date().toISOString();
    const posMap = new Map(orderedIds.map((id, idx) => [id, idx]));
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        posMap.has(t.id) ? { ...t, position: posMap.get(t.id)!, updatedAt: now } : t
      ),
    }));
  };

  const rolloverTasks = (ids: string[]) => {
    const idSet = new Set(ids);
    const now = new Date().toISOString();
    snd('complete');
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        idSet.has(t.id) ? { ...t, scheduledDate: logicalToday, updatedAt: now } : t
      ),
    }));
    showToast(`Moved ${ids.length} task(s) to Today`);
  };

  const createBlock = (input: {
    title: string;
    startMin: number;
    durationMin: number;
    taskId?: string;
    color?: string;
    localDateOverride?: string;
  }) => {
    const now = new Date().toISOString();
    snd('tick');
    const block: TimeBlock = {
      id: createId(),
      taskId: input.taskId,
      localDate: input.localDateOverride ?? selectedDate,
      title: input.title,
      startMin: input.startMin,
      durationMin: input.durationMin,
      color: input.color ?? 'accent',
      isFocusBlock: true,
      isCompleted: false,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      timeBlocks: [...prev.timeBlocks, block],
    }));
    showToast('Time block added');
  };

  const updateBlock = (id: string, patch: Partial<TimeBlock>) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      timeBlocks: prev.timeBlocks.map((b) =>
        b.id === id ? { ...b, ...patch, updatedAt: now } : b
      ),
    }));
  };

  const deleteBlock = (id: string) => {
    const now = new Date().toISOString();
    const target = state.timeBlocks.find((b) => b.id === id);
    const prevTimer = pendingExternalDeleteTimersRef.current.get(id);
    if (prevTimer) window.clearTimeout(prevTimer);

    // Delay external calendar deletion until after the Undo window so Undo stays consistent.
    if (target?.externalEventId && state.authUser?.mode === 'supabase') {
      const conn = state.calendarConnections.find((c) => c.id === target.externalConnectionId);
      const timer = window.setTimeout(() => {
        pendingExternalDeleteTimersRef.current.delete(id);
        if (conn?.provider === 'outlook') {
          invokeOutlookCalendarOAuth({ action: 'push-block', blockId: id, deleteExternal: true }).catch(() => {});
        } else {
          invokeGoogleCalendarOAuth({ action: 'push-block', blockId: id, deleteExternal: true }).catch(() => {});
        }
      }, 4800);
      pendingExternalDeleteTimersRef.current.set(id, timer);
    }
    setState((prev) => ({
      ...prev,
      timeBlocks: prev.timeBlocks.map((b) => (b.id === id ? { ...b, deletedAt: now } : b)),
    }));
    showToast(
      target ? `Removed "${target.title.slice(0, 28)}"` : 'Time block removed',
      () => {
        const pending = pendingExternalDeleteTimersRef.current.get(id);
        if (pending) {
          window.clearTimeout(pending);
          pendingExternalDeleteTimersRef.current.delete(id);
        }
        setState((prev) => ({
          ...prev,
          timeBlocks: prev.timeBlocks.map((b) =>
            b.id === id
              ? { ...b, deletedAt: undefined, updatedAt: new Date().toISOString() }
              : b
          ),
        }));
      }
    );
  };

  const toggleBlockComplete = (id: string) => {
    const now = new Date().toISOString();
    const b = state.timeBlocks.find((x) => x.id === id);
    if (b && !b.isCompleted) snd('complete');
    setState((prev) => ({
      ...prev,
      timeBlocks: prev.timeBlocks.map((blk) =>
        blk.id === id
          ? {
              ...blk,
              isCompleted: !blk.isCompleted,
              completedAt: !blk.isCompleted ? now : undefined,
              updatedAt: now,
            }
          : blk
      ),
    }));
  };

  const toggleHabit = (habit: Habit, date: string) => {
    const now = new Date().toISOString();
    const prevLog = state.habitLogs.find(
      (l) => l.habitId === habit.id && l.localDate === date
    );
    const becomingDone = !prevLog?.completed;
    snd(becomingDone ? 'bloom' : 'tick');
    if (becomingDone) showToast(`${habit.title} completed`);
    setState((prev) => {
      const existing = prev.habitLogs.find(
        (l) => l.habitId === habit.id && l.localDate === date
      );
      if (existing) {
        const completed = !existing.completed;
        return {
          ...prev,
          habitLogs: prev.habitLogs.map((l) =>
            l.id === existing.id
              ? {
                  ...l,
                  completed,
                  value: completed ? habit.goalValue : 0,
                  updatedAt: now,
                }
              : l
          ),
        };
      }
      return {
        ...prev,
        habitLogs: [
          ...prev.habitLogs,
          {
            id: createId(),
            habitId: habit.id,
            localDate: date,
            value: habit.goalValue,
            completed: true,
            updatedAt: now,
          },
        ],
      };
    });
  };

  const incrementHabit = (habit: Habit, date: string, delta: number) => {
    const now = new Date().toISOString();
    snd('tick');
    setState((prev) => {
      const existing = prev.habitLogs.find(
        (l) => l.habitId === habit.id && l.localDate === date
      );
      if (existing) {
        const nextVal = Math.max(0, existing.value + delta);
        if (!existing.completed && nextVal >= habit.goalValue) {
          snd('bloom');
          showToast(`${habit.title} target reached`);
        }
        return {
          ...prev,
          habitLogs: prev.habitLogs.map((l) =>
            l.id === existing.id
              ? { ...l, value: nextVal, completed: nextVal >= habit.goalValue, updatedAt: now }
              : l
          ),
        };
      }
      const startVal = Math.max(0, delta);
      return {
        ...prev,
        habitLogs: [
          ...prev.habitLogs,
          {
            id: createId(),
            habitId: habit.id,
            localDate: date,
            value: startVal,
            completed: startVal >= habit.goalValue,
            updatedAt: now,
          },
        ],
      };
    });
  };

  const addHabit = (input: {
    title: string;
    scheduleType: HabitScheduleType;
    weeklyTarget?: number;
    goalType: 'boolean' | 'numeric';
    goalValue: number;
    unit?: string;
  }) => {
    const now = new Date().toISOString();
    snd('tick');
    setState((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: createId(),
          title: input.title,
          icon: 'circle',
          color: 'accent',
          scheduleType: input.scheduleType,
          weeklyTarget: input.weeklyTarget,
          goalType: input.goalType,
          goalValue: input.goalValue,
          unit: input.unit,
          position: prev.habits.length,
          createdAt: now,
          updatedAt: now,
        },
      ],
    }));
    showToast(`Added habit "${input.title}"`);
  };

  const updateHabit = (
    id: string,
    patch: {
      title: string;
      scheduleType: HabitScheduleType;
      weeklyTarget?: number;
      goalType: 'boolean' | 'numeric';
      goalValue: number;
      unit?: string;
    }
  ) => {
    const now = new Date().toISOString();
    snd('tick');
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === id
          ? {
              ...h,
              title: patch.title,
              scheduleType: patch.scheduleType,
              weeklyTarget: patch.weeklyTarget,
              goalType: patch.goalType,
              goalValue: patch.goalValue,
              unit: patch.unit,
              updatedAt: now,
            }
          : h
      ),
    }));
    showToast(`Updated habit "${patch.title}"`);
  };

  const archiveHabit = (id: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === id ? { ...h, archivedAt: now } : h)),
    }));
  };

  const addWater = (amountMl: number, dateOverride?: string) => {
    const now = new Date().toISOString();
    const targetDate = dateOverride ?? selectedDate;
    const prevSum = state.waterLogs
      .filter((w) => !w.deletedAt && w.localDate === targetDate)
      .reduce((s, w) => s + w.amountMl, 0);
    if (prevSum < state.profile.waterGoalMl && prevSum + amountMl >= state.profile.waterGoalMl) {
      snd('streak');
      showToast('Hydration goal reached');
    } else {
      snd('water');
      showToast(`+${amountMl} ml water`);
    }
    setState((prev) => ({
      ...prev,
      waterLogs: [
        ...prev.waterLogs,
        { id: createId(), localDate: targetDate, amountMl, loggedAt: now },
      ],
    }));
  };

  const undoWater = () => {
    const now = new Date().toISOString();
    snd('tick');
    setState((prev) => {
      const latest = prev.waterLogs
        .filter((w) => !w.deletedAt && w.localDate === selectedDate)
        .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt))[0];
      if (!latest) return prev;
      return {
        ...prev,
        waterLogs: prev.waterLogs.map((w) =>
          w.id === latest.id ? { ...w, deletedAt: now } : w
        ),
      };
    });
  };

  const addQuickNote = (title: string, body: string) => {
    const now = new Date().toISOString();
    snd('tick');
    setState((prev) => ({
      ...prev,
      quickNotes: [
        {
          id: createId(),
          title,
          body,
          isPinned: false,
          isArchived: false,
          createdAt: now,
          updatedAt: now,
        },
        ...prev.quickNotes,
      ],
    }));
    showToast('Saved note');
  };

  const toggleNotePin = (id: string) => {
    setState((prev) => ({
      ...prev,
      quickNotes: prev.quickNotes.map((n) =>
        n.id === id ? { ...n, isPinned: !n.isPinned } : n
      ),
    }));
  };

  const toggleNoteArchive = (id: string) => {
    setState((prev) => ({
      ...prev,
      quickNotes: prev.quickNotes.map((n) =>
        n.id === id ? { ...n, isArchived: !n.isArchived } : n
      ),
    }));
  };

  const deleteNote = (id: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      quickNotes: prev.quickNotes.map((n) => (n.id === id ? { ...n, deletedAt: now } : n)),
    }));
    showToast('Note deleted', () => {
      setState((prev) => ({
        ...prev,
        quickNotes: prev.quickNotes.map((n) =>
          n.id === id ? { ...n, deletedAt: undefined, updatedAt: new Date().toISOString() } : n
        ),
      }));
    });
  };

  const convertNoteToTask = (id: string) => {
    const note = state.quickNotes.find((n) => n.id === id);
    if (!note) return;
    addTask(note.title || note.body.slice(0, 80), 'medium', false, 30, logicalToday);
    setState((prev) => ({
      ...prev,
      quickNotes: prev.quickNotes.map((n) =>
        n.id === id ? { ...n, isArchived: true } : n
      ),
    }));
  };

  const updateJournal = (date: string, patch: Partial<DailyJournal>) => {
    const now = new Date().toISOString();
    if (patch.dayClosedAt) {
      snd('streak');
      showToast('Day closed and streak updated');
    }
    setState((prev) => {
      const existing = prev.journals.find((j) => j.localDate === date);
      if (existing) {
        return {
          ...prev,
          journals: prev.journals.map((j) =>
            j.localDate === date ? { ...j, ...patch, updatedAt: now } : j
          ),
        };
      }
      return {
        ...prev,
        journals: [
          ...prev.journals,
          {
            id: createId(),
            localDate: date,
            morningIntention: '',
            freeformNotes: '',
            eveningWins: '',
            eveningBlockers: '',
            gratitude: '',
            threeGoodThings: ['', '', ''],
            oneLineMemory: '',
            mood: null,
            energy: null,
            sleepHours: null,
            ...patch,
            updatedAt: now,
          },
        ],
      };
    });
  };

  const applyTemplate = (template: DayTemplate) => {
    const now = new Date().toISOString();
    snd('complete');
    setState((prev) => {
      const newTasks = [...prev.tasks];
      const newBlocks = [...prev.timeBlocks];
      template.items.forEach((item) => {
        if (item.itemType === 'task') {
          newTasks.push({
            id: createId(),
            title: item.title,
            scheduledDate: logicalToday,
            isTopThree: Boolean(item.isTopThree),
            priority: item.priority,
            status: 'todo',
            estimatedMinutes: item.durationMin ?? 30,
            subtasks: [],
            tags: ['template'],
            position: newTasks.length,
            createdAt: now,
            updatedAt: now,
          });
        } else {
          newBlocks.push({
            id: createId(),
            localDate: logicalToday,
            title: item.title,
            startMin: item.startMin ?? 540,
            durationMin: item.durationMin ?? 60,
            color: item.priority === 'top' ? 'accent' : 'water',
            isFocusBlock: item.priority === 'top' || item.priority === 'high',
            isCompleted: false,
            createdAt: now,
            updatedAt: now,
          });
        }
      });
      return { ...prev, tasks: newTasks, timeBlocks: newBlocks };
    });
    showToast(`Applied "${template.name}"`);
  };

  const addRecurringRule = (rule: Omit<RecurringRule, 'id' | 'createdAt' | 'isActive'>) => {
    setState((prev) => ({
      ...prev,
      recurringRules: [
        ...prev.recurringRules,
        { ...rule, id: createId(), isActive: true, createdAt: new Date().toISOString() },
      ],
    }));
  };

  const toggleRecurringRule = (id: string) => {
    setState((prev) => ({
      ...prev,
      recurringRules: prev.recurringRules.map((r) =>
        r.id === id ? { ...r, isActive: !r.isActive } : r
      ),
    }));
  };

  const deleteRecurringRule = (id: string) => {
    if (state.authUser?.mode === 'supabase') {
      const client = getSupabaseClient();
      if (client) {
        client.from('recurring_rules').delete().eq('id', id).eq('user_id', state.authUser.id).then();
      }
    }
    setState((prev) => ({
      ...prev,
      recurringRules: prev.recurringRules.filter((r) => r.id !== id),
    }));
  };

  const materializeRulesToday = () => {
    const now = new Date().toISOString();
    snd('complete');
    setState((prev) => {
      const nextTasks = [...prev.tasks];
      const nextBlocks = [...prev.timeBlocks];
      prev.recurringRules
        .filter((r) => r.isActive)
        .forEach((rule) => {
          if (rule.entityType === 'task') {
            const exists = nextTasks.some(
              (t) =>
                !t.deletedAt && t.recurringRuleId === rule.id && t.scheduledDate === logicalToday
            );
            if (!exists) {
              nextTasks.push({
                id: createId(),
                recurringRuleId: rule.id,
                title: rule.title,
                scheduledDate: logicalToday,
                isTopThree: rule.priority === 'top',
                priority: rule.priority,
                status: 'todo',
                estimatedMinutes: rule.estimatedMinutes,
                subtasks: [],
                tags: ['recurring'],
                position: nextTasks.length,
                createdAt: now,
                updatedAt: now,
              });
            }
          } else {
            const exists = nextBlocks.some(
              (b) =>
                !b.deletedAt && b.recurringRuleId === rule.id && b.localDate === logicalToday
            );
            if (!exists) {
              nextBlocks.push({
                id: createId(),
                recurringRuleId: rule.id,
                localDate: logicalToday,
                title: rule.title,
                startMin: rule.defaultStartMin ?? 540,
                durationMin: rule.estimatedMinutes,
                color: 'accent',
                isFocusBlock: true,
                isCompleted: false,
                createdAt: now,
                updatedAt: now,
              });
            }
          }
        });
      return { ...prev, tasks: nextTasks, timeBlocks: nextBlocks };
    });
    showToast("Materialized today's routines");
  };

  const updateFocusGoal = (id: string, patch: Partial<FocusGoal>) => {
    setState((prev) => ({
      ...prev,
      focusGoals: prev.focusGoals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    }));
  };

  const addFocusGoal = (
    area: string,
    headline: string,
    milestone: string,
    color: string
  ) => {
    snd('bloom');
    setState((prev) => ({
      ...prev,
      focusGoals: [
        ...prev.focusGoals,
        {
          id: createId(),
          area,
          headline,
          milestone,
          progress: 0,
          color,
          subMilestones: [],
        },
      ],
    }));
    showToast(`Added "${area}" node`);
  };

  const deleteFocusGoal = (id: string) => {
    snd('tick');
    if (state.authUser?.mode === 'supabase') {
      const client = getSupabaseClient();
      if (client) {
        client.from('focus_goals').delete().eq('id', id).eq('user_id', state.authUser.id).then();
      }
    }
    setState((prev) => ({
      ...prev,
      focusGoals: prev.focusGoals.filter((g) => g.id !== id),
    }));
    showToast('Removed node');
  };

  const addBook = (input: {
    title: string;
    author: string;
    totalPages: number;
    status: BookStatus;
    coverFrom: string;
    coverTo: string;
    note?: string;
  }) => {
    const now = new Date().toISOString();
    snd('tick');
    setState((prev) => ({
      ...prev,
      books: [
        {
          id: createId(),
          title: input.title,
          author: input.author,
          status: input.status,
          pagesRead: input.status === 'finished' ? input.totalPages : 0,
          totalPages: input.totalPages,
          coverFrom: input.coverFrom,
          coverTo: input.coverTo,
          rating: null,
          note: input.note,
          isActive: input.status === 'reading' && !prev.books.some((b) => b.isActive),
          finishedAt: input.status === 'finished' ? logicalToday : undefined,
          createdAt: now,
        },
        ...prev.books,
      ],
    }));
    showToast(`Added "${input.title}" to Shelf`);
  };

  const updateBook = (id: string, patch: Partial<Book>) => {
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const adjustBookPages = (id: string, delta: number) => {
    snd('tick');
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => {
        if (b.id !== id) return b;
        const nextPages = Math.max(0, Math.min(b.totalPages, b.pagesRead + delta));
        const justFinished = b.status !== 'finished' && nextPages >= b.totalPages;
        if (justFinished) {
          snd('streak');
          showToast(`Finished "${b.title}"`);
        }
        return {
          ...b,
          pagesRead: nextPages,
          status: nextPages >= b.totalPages ? 'finished' : nextPages > 0 ? 'reading' : b.status,
          finishedAt: justFinished ? logicalToday : b.finishedAt,
        };
      }),
    }));
  };

  const setActiveBook = (id: string) => {
    snd('switch');
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => ({
        ...b,
        isActive: b.id === id,
        status: b.id === id && b.status === 'queued' ? 'reading' : b.status,
      })),
    }));
    showToast('Linked active book to Today');
  };

  const deleteBook = (id: string) => {
    snd('tick');
    if (state.authUser?.mode === 'supabase') {
      const client = getSupabaseClient();
      if (client) {
        client.from('books').delete().eq('id', id).eq('user_id', state.authUser.id).then();
      }
    }
    setState((prev) => ({
      ...prev,
      books: prev.books.filter((b) => b.id !== id),
    }));
    showToast('Removed book from Shelf');
  };

  const handleAuthenticated = async (user: AuthUser, isNewAccount: boolean) => {
    snd('complete');
    if (user.mode === 'supabase') {
      const base = buildEmptyState(user);
      if (isNewAccount) {
        applyingRemoteRef.current = true;
        hasHydratedRemoteRef.current = true;
        setState(base);
        setShowAuthScreen(false);
        setShowOnboarding(true);
        window.setTimeout(() => {
          applyingRemoteRef.current = false;
        }, 150);
        return;
      }
      let remote: Partial<PlannerState> | null = null;
      try {
        remote = await pullAllRemoteState(user.id, base);
      } catch {
        remote = null;
      }
      if (!remote) {
        showToast('Signed in — cloud sync will retry shortly');
        hasHydratedRemoteRef.current = true;
        setState(base);
        setShowAuthScreen(false);
        return;
      }
      const mergedName = remote.profile?.displayName || user.displayName;
      applyingRemoteRef.current = true;
      hasHydratedRemoteRef.current = true;
      setState({
        ...base,
        ...remote,
        authUser: { ...user, displayName: mergedName },
        profile: {
          ...base.profile,
          ...(remote.profile ?? {}),
          id: user.id,
          displayName: mergedName,
        },
        outbox: [],
      });
      setShowAuthScreen(false);
      scheduleApplyingRemoteClear();
      if (remote.profile && !remote.profile.hasCompletedOnboarding) {
        setShowOnboarding(true);
      } else {
        showToast(`Welcome back, ${mergedName}`);
      }
      return;
    }

    // Local account mode
    const needsOnboarding = isNewAccount || !stateRef.current.profile.hasCompletedOnboarding;
    setState((prev) => {
      const base = isNewAccount ? buildEmptyState(user) : prev;
      return {
        ...base,
        authUser: user,
        profile: { ...base.profile, id: user.id, displayName: user.displayName },
      };
    });
    setShowAuthScreen(false);
    if (needsOnboarding) {
      setShowOnboarding(true);
    } else {
      showToast(`Welcome back, ${user.displayName}`);
    }
  };

  const handleSignOut = async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    snd('switch');
    hasHydratedRemoteRef.current = false;
    applyingRemoteRef.current = false;
    if (applyingRemoteTimerRef.current) {
      window.clearTimeout(applyingRemoteTimerRef.current);
      applyingRemoteTimerRef.current = null;
    }
    pendingExternalDeleteTimersRef.current.forEach((t) => window.clearTimeout(t));
    pendingExternalDeleteTimersRef.current.clear();
    clearStoredState();
    setState(buildSeedState());
    setShowOnboarding(false);
    setShowAuthScreen(true);
  };

  const handleDeleteAccount = async (): Promise<string | null> => {
    if (state.authUser?.mode === 'supabase') {
      const res = await invokeDeleteAccount();
      if (!res.ok) return res.error ?? 'Could not delete account.';
      const client = getSupabaseClient();
      if (client) {
        await client.auth.signOut().catch(() => {});
      }
    }
    try {
      localStorage.removeItem('slate_state_v1');
      localStorage.removeItem('dayframe_state_v2');
    } catch {
      // ignore storage errors
    }
    const fresh = buildSeedState();
    setState({ ...fresh, authUser: null });
    setShowOnboarding(false);
    setShowAuthScreen(true);
    showToast('Account deleted');
    return null;
  };

  const handleOnboardingComplete = (payload: {
    displayName: string;
    focusYearTitle: string;
    dayStartHour: number;
    dayStartMinute: number;
    waterGoalMl: number;
    waterUnit: 'ml' | 'oz';
    theme: Profile['theme'];
    shaderStyle: Profile['shaderStyle'];
    glassOpacity: number;
    starterHabits: Array<{ title: string; goalType: 'boolean' | 'numeric'; goalValue: number; unit?: string }>;
    topThree: string[];
  }) => {
    const now = new Date().toISOString();
    snd('streak');
    setState((prev) => {
      const existingHabitTitles = new Set(prev.habits.map((h) => h.title.toLowerCase()));
      const newHabits: Habit[] = payload.starterHabits
        .filter((h) => !existingHabitTitles.has(h.title.toLowerCase()))
        .map((h, idx) => ({
          id: createId(),
          title: h.title,
          icon: 'circle',
          color: 'accent',
          scheduleType: 'daily',
          goalType: h.goalType,
          goalValue: h.goalValue,
          unit: h.unit,
          position: prev.habits.length + idx,
          createdAt: now,
          updatedAt: now,
        }));

      const newTasks = payload.topThree.map((title, idx) => ({
        id: createId(),
        title,
        scheduledDate: logicalToday,
        isTopThree: true,
        topThreeRank: (idx + 1) as 1 | 2 | 3,
        priority: 'top' as const,
        status: 'todo' as const,
        estimatedMinutes: 45,
        subtasks: [],
        tags: ['day-1'],
        position: idx,
        createdAt: now,
        updatedAt: now,
      }));

      return {
        ...prev,
        profile: {
          ...prev.profile,
          displayName: payload.displayName,
          focusYearTitle: payload.focusYearTitle,
          dayStartHour: payload.dayStartHour,
          dayStartMinute: payload.dayStartMinute,
          waterGoalMl: payload.waterGoalMl,
          waterUnit: payload.waterUnit,
          theme: payload.theme,
          shaderStyle: payload.shaderStyle,
          glassOpacity: payload.glassOpacity,
          hasCompletedOnboarding: true,
          updatedAt: now,
        },
        habits: newHabits.length > 0 ? [...prev.habits, ...newHabits] : prev.habits,
        tasks: newTasks.length > 0 ? [...newTasks, ...prev.tasks] : prev.tasks,
      };
    });
    setShowOnboarding(false);
    if (state.authUser?.mode === 'supabase') {
      pushRemoteProfile(state.authUser.id, {
        displayName: payload.displayName,
        focusYearTitle: payload.focusYearTitle,
        dayStartHour: payload.dayStartHour,
        dayStartMinute: payload.dayStartMinute,
        waterGoalMl: payload.waterGoalMl,
        waterUnit: payload.waterUnit,
        theme: payload.theme,
        shaderStyle: payload.shaderStyle,
        glassOpacity: payload.glassOpacity,
        hasCompletedOnboarding: true,
      }).catch(() => {});
    }
    setActiveView('today');
    showToast(`Welcome to Slate, ${payload.displayName}`);
  };

  const handleStartGoogleOAuth = async (): Promise<{
    error?: string;
    callbackUrl?: string;
  }> => {
    if (state.authUser?.mode !== 'supabase') {
      return { error: 'Sign in with your Supabase account first.' };
    }
    let redirectTo = window.location.origin;
    if (isTauri()) {
      try {
        const loopback = await startDesktopOAuthLoopback();
        redirectTo = loopback.redirectUrl;
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Could not start desktop OAuth listener.' };
      }
    }
    const res = await invokeGoogleCalendarOAuth({
      action: 'start',
      redirectTo,
    });
    if (res.ok && res.url) {
      if (isTauri()) {
        await openExternalUrl(res.url);
        showToast('Complete Google sign-in in your browser...');
      } else {
        window.location.href = res.url;
      }
      return {};
    }
    return {
      error: res.error ?? 'Could not start Google Calendar sign-in.',
      callbackUrl: res.callbackUrl,
    };
  };

  const handleListGoogleCalendars = async (): Promise<{
    calendars?: GoogleCalendarOption[];
    error?: string;
  }> => {
    if (state.authUser?.mode !== 'supabase') {
      return { error: 'Sign in with your Supabase account first.' };
    }
    const res = await invokeGoogleCalendarOAuth({ action: 'list-calendars' });
    if (!res.ok) return { error: res.error ?? 'Could not load Google calendars.' };
    return { calendars: res.calendars ?? [] };
  };

  const handleToggleGoogleCalendar = async (
    cal: GoogleCalendarOption,
    enabled: boolean
  ): Promise<string | null> => {
    if (state.authUser?.mode !== 'supabase') {
      return 'Sign in with your Supabase account first.';
    }
    const res = await invokeGoogleCalendarOAuth({
      action: 'toggle-calendar',
      calendarId: cal.id,
      summary: cal.summary,
      color: cal.backgroundColor,
      enabled,
    });
    if (!res.ok) return res.error ?? 'Could not update calendar.';
    const calData = await pullCalendarData(state.authUser.id);
    setState((prev) => ({
      ...prev,
      calendarConnections: calData.connections,
      externalEvents: calData.events,
    }));
    showToast(enabled ? `Synced ${cal.summary}` : `Hidden ${cal.summary}`);
    return null;
  };

  const handleStartOutlookOAuth = async (): Promise<{
    error?: string;
    callbackUrl?: string;
  }> => {
    if (state.authUser?.mode !== 'supabase') {
      return { error: 'Sign in with your Supabase account first.' };
    }
    let redirectTo = window.location.origin;
    if (isTauri()) {
      try {
        const loopback = await startDesktopOAuthLoopback();
        redirectTo = loopback.redirectUrl;
      } catch (err) {
        return { error: err instanceof Error ? err.message : 'Could not start desktop OAuth listener.' };
      }
    }
    const res = await invokeOutlookCalendarOAuth({
      action: 'start',
      redirectTo,
    });
    if (res.ok && res.url) {
      if (isTauri()) {
        await openExternalUrl(res.url);
        showToast('Complete Microsoft sign-in in your browser...');
      } else {
        window.location.href = res.url;
      }
      return {};
    }
    return {
      error: res.error ?? 'Could not start Microsoft Outlook sign-in.',
      callbackUrl: res.callbackUrl,
    };
  };

  const handleListOutlookCalendars = async (): Promise<{
    calendars?: GoogleCalendarOption[];
    error?: string;
  }> => {
    if (state.authUser?.mode !== 'supabase') {
      return { error: 'Sign in with your Supabase account first.' };
    }
    const res = await invokeOutlookCalendarOAuth({ action: 'list-calendars' });
    if (!res.ok) return { error: res.error ?? 'Could not load Outlook calendars.' };
    return { calendars: res.calendars ?? [] };
  };

  const handleToggleOutlookCalendar = async (
    cal: GoogleCalendarOption,
    enabled: boolean
  ): Promise<string | null> => {
    if (state.authUser?.mode !== 'supabase') {
      return 'Sign in with your Supabase account first.';
    }
    const res = await invokeOutlookCalendarOAuth({
      action: 'toggle-calendar',
      calendarId: cal.id,
      summary: cal.summary,
      color: cal.backgroundColor,
      enabled,
    });
    if (!res.ok) return res.error ?? 'Could not update Outlook calendar.';
    const calData = await pullCalendarData(state.authUser.id);
    setState((prev) => ({
      ...prev,
      calendarConnections: calData.connections,
      externalEvents: calData.events,
    }));
    showToast(enabled ? `Synced ${cal.summary}` : `Hidden ${cal.summary}`);
    return null;
  };

  const handleSetCalendarSyncDirection = async (
    connectionId: string,
    provider: string,
    syncDirection: 'read' | 'two_way'
  ): Promise<string | null> => {
    if (state.authUser?.mode !== 'supabase') return 'Sign in first.';
    // Optimistically update local state
    setState((prev) => ({
      ...prev,
      calendarConnections: prev.calendarConnections.map((c) =>
        c.id === connectionId ? { ...c, syncDirection } : c
      ),
    }));
    const res =
      provider === 'outlook'
        ? await invokeOutlookCalendarOAuth({ action: 'set-sync-direction', connectionId, syncDirection })
        : await invokeGoogleCalendarOAuth({ action: 'set-sync-direction', connectionId, syncDirection });
    if (!res.ok) {
      setState((prev) => ({
        ...prev,
        calendarConnections: prev.calendarConnections.map((c) =>
          c.id === connectionId
            ? { ...c, syncDirection: syncDirection === 'two_way' ? 'read' : 'two_way' }
            : c
        ),
      }));
      return res.error ?? 'Could not update sync direction.';
    }
    showToast(syncDirection === 'two_way' ? 'Two-way write-back enabled' : 'Switched to read-only');
    return null;
  };

  const handlePushBlockToCalendar = async (block: TimeBlock) => {
    if (state.authUser?.mode !== 'supabase') {
      showToast('Sign in to sync blocks to calendar');
      return;
    }
    const preferredConn =
      state.calendarConnections.find((c) => c.id === block.externalConnectionId) ??
      state.calendarConnections.find(
        (c) => (c.provider === 'google' || c.provider === 'outlook') && c.isEnabled && c.syncDirection === 'two_way'
      ) ??
      state.calendarConnections.find(
        (c) => (c.provider === 'google' || c.provider === 'outlook') && c.isEnabled
      );

    if (!preferredConn) {
      showToast('Connect Google or Outlook Calendar in Settings first');
      return;
    }

    const [y, m, d] = block.localDate.split('-').map(Number);
    const startDt = new Date(y, m - 1, d, Math.floor(block.startMin / 60), block.startMin % 60, 0, 0);
    const endDt = new Date(startDt.getTime() + Math.max(15, block.durationMin) * 60_000);
    const payload = {
      action: 'push-block' as const,
      blockId: block.id,
      connectionId: preferredConn.id,
      title: block.title,
      notes: block.notes,
      startIso: startDt.toISOString(),
      endIso: endDt.toISOString(),
    };

    const res =
      preferredConn.provider === 'outlook'
        ? await invokeOutlookCalendarOAuth(payload)
        : await invokeGoogleCalendarOAuth(payload);

    if (!res.ok) {
      showToast(res.error ?? 'Could not push block to calendar');
      if (res.error?.includes('Reconnect')) setActiveView('settings');
      return;
    }

    setState((prev) => ({
      ...prev,
      timeBlocks: prev.timeBlocks.map((b) =>
        b.id === block.id
          ? {
              ...b,
              externalEventId: res.externalEventId ?? b.externalEventId,
              externalConnectionId: res.connectionId ?? preferredConn.id,
            }
          : b
      ),
    }));
    snd('complete');
    showToast(
      block.externalEventId
        ? `Updated on ${preferredConn.displayName}`
        : `Pushed to ${preferredConn.displayName}`
    );
  };

  const handleConnectAppleCalendar = async (
    appleId: string,
    appPassword: string,
    displayName: string,
    color: string
  ): Promise<string | null> => {
    if (state.authUser?.mode !== 'supabase') {
      return 'Sign in with your Supabase account first.';
    }
    const res = await invokeAppleCalendarSync({
      action: 'connect',
      appleId,
      appPassword,
      displayName,
      color,
    });
    if (!res.ok) return res.error ?? 'Could not connect Apple Calendar.';
    const cal = await pullCalendarData(state.authUser.id);
    setState((prev) => ({
      ...prev,
      calendarConnections: cal.connections,
      externalEvents: cal.events,
    }));
    showToast(`Synced ${res.syncedCount ?? 0} Apple Calendar events`);
    return null;
  };

  const handleConnectCalendarUrl = async (
    icsUrl: string,
    displayName: string,
    color: string
  ): Promise<string | null> => {
    if (state.authUser?.mode !== 'supabase') {
      return 'Sign in with your Supabase account to connect a live calendar feed.';
    }
    const res = await invokeCalendarSync({ action: 'connect', icsUrl, displayName, color });
    if (!res.ok) return res.error ?? 'Failed to connect calendar.';
    const cal = await pullCalendarData(state.authUser.id);
    setState((prev) => ({
      ...prev,
      calendarConnections: cal.connections,
      externalEvents: cal.events,
    }));
    showToast(`Synced ${res.syncedCount ?? 0} calendar events`);
    return null;
  };

  const handleSyncCalendars = async () => {
    if (state.authUser?.mode !== 'supabase') return;
    const results = await Promise.allSettled([
      invokeCalendarSync({ action: 'sync' }),
      invokeGoogleCalendarOAuth({ action: 'sync' }),
      invokeOutlookCalendarOAuth({ action: 'sync' }),
      invokeAppleCalendarSync({ action: 'sync' }),
    ]);
    let total = 0;
    let failures = 0;
    for (const r of results) {
      if (r.status === 'fulfilled' && r.value?.ok) {
        total += r.value.syncedCount ?? 0;
      } else if (r.status === 'rejected') {
        failures += 1;
      }
    }
    const cal = await pullCalendarData(state.authUser.id);
    setState((prev) => ({
      ...prev,
      calendarConnections: cal.connections,
      externalEvents: cal.events,
    }));
    showToast(
      failures > 0
        ? `Refreshed ${total} events (${failures} provider error)`
        : `Refreshed ${total} calendar events`
    );
  };

  const handleDisconnectCalendar = async (connectionId: string, provider: string) => {
    if (state.authUser?.mode === 'supabase' && !connectionId.startsWith('local-')) {
      try {
        if (provider === 'google') {
          await invokeGoogleCalendarOAuth({ action: 'disconnect', connectionId });
        } else if (provider === 'outlook') {
          await invokeOutlookCalendarOAuth({ action: 'disconnect', connectionId });
        } else if (provider === 'apple') {
          await invokeAppleCalendarSync({ action: 'disconnect', connectionId });
        } else {
          await invokeCalendarSync({ action: 'disconnect', connectionId });
        }
      } catch {
        showToast('Could not disconnect calendar — please try again');
        return;
      }
    }
    setState((prev) => ({
      ...prev,
      calendarConnections: prev.calendarConnections.filter((c) => c.id !== connectionId),
      externalEvents: prev.externalEvents.filter((ev) => ev.connectionId !== connectionId),
    }));
    showToast('Calendar disconnected');
  };

  const handleImportLocalIcs = async (file: File) => {
    const text = await file.text();
    if (!text.includes('BEGIN:VCALENDAR')) {
      showToast('Invalid .ics file');
      return;
    }
    const connId = `local-${createId()}`;
    const events = parseLocalIcsFile(text, connId, '#38BDF8');
    setState((prev) => ({
      ...prev,
      calendarConnections: [
        ...prev.calendarConnections,
        {
          id: connId,
          provider: 'ics',
          displayName: file.name.replace(/\.ics$/i, ''),
          color: '#38BDF8',
          lastSyncedAt: new Date().toISOString(),
          isEnabled: true,
        },
      ],
      externalEvents: [...prev.externalEvents, ...events],
    }));
    showToast(`Imported ${events.length} events from ${file.name}`);
  };

  const handleSyncNow = async () => {
    if (state.authUser?.mode !== 'supabase') return;
    await pushAllLocalState(state.authUser.id, state);
    const remote = await pullAllRemoteState(state.authUser.id, state);
    if (remote) {
      applyingRemoteRef.current = true;
      setState((prev) => ({
        ...prev,
        ...remote,
        authUser: prev.authUser,
        outbox: [],
      }));
      window.setTimeout(() => {
        applyingRemoteRef.current = false;
      }, 150);
    }
    showToast('Cloud sync complete');
  };

  const resetDemoData = () => {
    const fresh = buildSeedState();
    setState(fresh);
    setSelectedDate(getLogicalDate(new Date(), fresh.profile.dayStartHour));
    showToast('Demo data reset');
  };

  const mainContent = legalPage ? (
    <Suspense
      fallback={<div className="min-h-screen w-screen bg-bg" />}
    >
      <LegalPage
        page={legalPage}
        theme={themeDef}
        shaderStyle={state.profile.shaderStyle}
        shaderSpeed={state.profile.shaderSpeed}
        onSwitchPage={openLegalPage}
        onBack={closeLegalPage}
      />
    </Suspense>
  ) : showAuthScreen ? (
    <AuthScreen
      theme={themeDef}
      shaderStyle={state.profile.shaderStyle}
      shaderSpeed={state.profile.shaderSpeed}
      onAuthenticated={handleAuthenticated}
      onSkipDemo={() => {
        snd('switch');
        setShowAuthScreen(false);
      }}
      onOpenLegal={openLegalPage}
    />
  ) : showOnboarding ? (
    <OnboardingFlow
      profile={state.profile}
      activeTheme={themeDef}
      onLivePreview={updateProfile}
      onComplete={handleOnboardingComplete}
    />
  ) : null;

  const toastNode = (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 450, damping: 30 }}
            className="pointer-events-auto flex items-center gap-3 rounded-full border border-accent/40 bg-surface/95 px-4 py-2 text-xs font-semibold text-text shadow-lg backdrop-blur-xl"
          >
            <span>{toast.msg}</span>
            {toast.undo && (
              <button
                type="button"
                onClick={() => {
                  toast.undo?.();
                  if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
                  setToast(null);
                }}
                className="rounded-full bg-accent px-2.5 py-0.5 text-[11px] font-bold text-accent-fg transition hover:brightness-110 active:scale-95"
              >
                Undo
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  if (mainContent) {
    return (
      <>
        {mainContent}
        {toastNode}
      </>
    );
  }

  return (
    <div className="relative flex h-screen w-screen flex-col overflow-hidden bg-bg text-text">
      {/* Plane 0: Full-page animated Paper Shaders backdrop matching active theme & shader style */}
      <ShaderBackdrop
        variant={state.profile.shaderStyle}
        colors={themeDef.shaderColors}
        speed={state.profile.shaderSpeed}
        distortion={0.85}
        swirl={0.65}
        opacity={1}
        className="fixed inset-0 z-0"
      />
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            themeDef.mode === 'light'
              ? 'linear-gradient(180deg, rgba(255,255,255,0.14) 0%, rgba(248,250,252,0.26) 100%)'
              : 'linear-gradient(180deg, rgba(8,10,22,0.16) 0%, rgba(6,9,18,0.34) 100%)',
        }}
      />
      <div className="canvas-grid pointer-events-none fixed inset-0 z-0 opacity-75" />
      <div className="surface-grain pointer-events-none fixed inset-0 z-0" />
      <div
        data-slate-bg-transition=""
        className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
        aria-hidden="true"
      />

      {/* Plane 3: Floating OS navigation dock */}
      <TopNavBar
        activeView={activeView}
        onSelectView={(v) => {
          snd('switch');
          setActiveView(v);
        }}
        soundEnabled={state.profile.soundEnabled}
        onToggleSound={() => updateProfile({ soundEnabled: !state.profile.soundEnabled })}
        onOpenQuickCapture={() => setQuickCaptureOpen(true)}
        onOpenCloseDay={() => setCloseDayOpen(true)}
        onOpenFocusTimer={() =>
          setFocusSession({
            open: true,
            minimized: false,
            title: 'Deep Work Sprint',
            minutes: 25,
          })
        }
        onOpenSundayReset={() => setSundayResetOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onJumpToday={() => {
          setSelectedDate(logicalToday);
          setActiveView('today');
        }}
        dayClosedStreak={dayClosedStreak?.current ?? 0}
      />

      {/* Plane 2: Recessed scrollable stage so content visibly glides beneath the floating dock */}
      <main
        className="relative z-10 min-h-0 flex-1 overflow-y-auto px-5 pt-2 lg:px-7"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0px, black 14px, black 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0px, black 14px, black 100%)',
        }}
      >
        <div className="mx-auto h-full w-full max-w-[1480px]">
          <SkeletonHandoff handoffKey={activeView} delayMs={135}>
            <div className="h-full">
            {activeView === 'today' && (
              <TodayView
                state={state}
                theme={themeDef}
                selectedDate={selectedDate}
                logicalToday={logicalToday}
                pillars={pillars}
                dayClosedStreak={dayClosedStreak?.current ?? 0}
                hydrationStreak={hydrationStreak}
                onChangeDate={setSelectedDate}
                onAddTask={(title, priority, isTopThree, est) =>
                  addTask(title, priority, isTopThree, est)
                }
                onToggleTask={toggleTask}
                onToggleTopThree={toggleTopThree}
                onDeleteTask={deleteTask}
                onAddSubtask={addSubtask}
                onToggleSubtask={toggleSubtask}
                onDeleteSubtask={deleteSubtask}
                onAddTaskTag={addTaskTag}
                onRemoveTaskTag={removeTaskTag}
                onReorderTasks={reorderTasks}
                onRolloverTasks={rolloverTasks}
                onCreateBlock={createBlock}
                onUpdateBlock={updateBlock}
                onDeleteBlock={deleteBlock}
                onToggleBlockComplete={toggleBlockComplete}
                onStartFocus={(block) =>
                  setFocusSession({
                    open: true,
                    minimized: false,
                    title: block.title,
                    blockId: block.id,
                    minutes: Math.max(5, block.durationMin),
                  })
                }
                canPushToCalendar={state.calendarConnections.some(
                  (c) => (c.provider === 'google' || c.provider === 'outlook') && c.isEnabled
                )}
                onPushBlockToCalendar={handlePushBlockToCalendar}
                onToggleHabit={toggleHabit}
                onIncrementHabit={incrementHabit}
                onManageHabits={() => setActiveView('habits')}
                onAdjustBookPages={adjustBookPages}
                onOpenShelf={() => setActiveView('shelf')}
                onAddWater={(ml) => addWater(ml)}
                onUndoWater={undoWater}
                onAddQuickNote={(body) => addQuickNote('', body)}
                onToggleNotePin={toggleNotePin}
                onConvertNoteToTask={convertNoteToTask}
                onUpdateJournal={updateJournal}
                onOpenCloseDay={() => setCloseDayOpen(true)}
                onOpenAllNotes={() => setActiveView('notes')}
              />
            )}

            <Suspense
              fallback={
                <div className="bento-card flex h-64 items-center justify-center p-6 text-xs text-muted">
                  Loading view...
                </div>
              }
            >
            {activeView === 'week' && (
              <WeekView
                state={state}
                logicalToday={logicalToday}
                onUpdateBlock={updateBlock}
                onCreateBlock={(d, title, startMin, durationMin) =>
                  createBlock({ title, startMin, durationMin, localDateOverride: d })
                }
                onToggleBlockComplete={toggleBlockComplete}
                onOpenDay={(d) => {
                  setSelectedDate(d);
                  setActiveView('today');
                }}
                onOpenSundayReset={() => setSundayResetOpen(true)}
              />
            )}

            {activeView === 'focus-map' && (
              <FocusMapView
                yearTitle={state.profile.focusYearTitle}
                goals={state.focusGoals}
                theme={themeDef}
                onUpdateYearTitle={(focusYearTitle) => updateProfile({ focusYearTitle })}
                onUpdateGoal={updateFocusGoal}
                onAddGoal={addFocusGoal}
                onDeleteGoal={deleteFocusGoal}
              />
            )}

            {activeView === 'habits' && (
              <HabitsStreaksView
                state={state}
                theme={themeDef}
                logicalToday={logicalToday}
                streaks={streaks}
                onToggleHabitToday={toggleHabit}
                onAddHabit={addHabit}
                onUpdateHabit={updateHabit}
                onArchiveHabit={archiveHabit}
              />
            )}

            {activeView === 'journal' && (
              <JournalView
                journals={state.journals}
                logicalToday={logicalToday}
                onUpdateJournal={updateJournal}
                onOpenCloseDay={() => setCloseDayOpen(true)}
              />
            )}

            {activeView === 'notes' && (
              <NotesView
                notes={state.quickNotes}
                onAddNote={addQuickNote}
                onTogglePin={toggleNotePin}
                onToggleArchive={toggleNoteArchive}
                onDeleteNote={deleteNote}
                onConvertToTask={convertNoteToTask}
              />
            )}

            {activeView === 'shelf' && (
              <BookshelfView
                books={state.books}
                onAddBook={addBook}
                onUpdateBook={updateBook}
                onAdjustPages={adjustBookPages}
                onSetActiveBook={setActiveBook}
                onDeleteBook={deleteBook}
              />
            )}

            {activeView === 'templates' && (
              <TemplatesView
                templates={state.dayTemplates}
                recurringRules={state.recurringRules}
                onApplyTemplate={applyTemplate}
                onAddRecurringRule={addRecurringRule}
                onToggleRecurringRule={toggleRecurringRule}
                onDeleteRecurringRule={deleteRecurringRule}
                onMaterializeRulesToday={materializeRulesToday}
              />
            )}

            {activeView === 'settings' && (
              <SettingsView
                state={state}
                platformInfo={platformInfo}
                closeToTray={closeToTrayPref}
                onToggleCloseToTray={handleToggleCloseToTray}
                blockReminders={blockRemindersPref}
                onToggleBlockReminders={handleToggleBlockReminders}
                onUpdateProfile={updateProfile}
                onReplayOnboarding={() => {
                  snd('switch');
                  setShowOnboarding(true);
                }}
                onSignOut={handleSignOut}
                onDeleteAccount={handleDeleteAccount}
                onSyncNow={handleSyncNow}
                onOpenLegal={openLegalPage}
                onStartGoogleOAuth={handleStartGoogleOAuth}
                onListGoogleCalendars={handleListGoogleCalendars}
                onToggleGoogleCalendar={handleToggleGoogleCalendar}
                onStartOutlookOAuth={handleStartOutlookOAuth}
                onListOutlookCalendars={handleListOutlookCalendars}
                onToggleOutlookCalendar={handleToggleOutlookCalendar}
                onSetCalendarSyncDirection={handleSetCalendarSyncDirection}
                onConnectAppleCalendar={handleConnectAppleCalendar}
                onConnectCalendarUrl={handleConnectCalendarUrl}
                onSyncCalendars={handleSyncCalendars}
                onDisconnectCalendar={handleDisconnectCalendar}
                onImportLocalIcs={handleImportLocalIcs}
                onResetDemoData={resetDemoData}
              />
            )}
            </Suspense>
            </div>
          </SkeletonHandoff>
        </div>
      </main>

      {/* Modals */}
      <CloseDayModal
        open={closeDayOpen}
        dateStr={selectedDate}
        journal={state.journals.find((j) => j.localDate === selectedDate)}
        pillars={pillars}
        dayClosedStreak={dayClosedStreak?.current ?? 0}
        onClose={() => setCloseDayOpen(false)}
        onSaveAndClose={(patch) => updateJournal(selectedDate, patch)}
      />

      <QuickCaptureModal
        open={quickCaptureOpen}
        waterUnit={state.profile.waterUnit}
        presetsMl={state.profile.waterPresetsMl}
        onClose={() => setQuickCaptureOpen(false)}
        onAddTask={(title, isTopThree) =>
          addTask(title, isTopThree ? 'top' : 'medium', isTopThree, 30, logicalToday)
        }
        onAddNote={(body) => addQuickNote('', body)}
        onAddWater={(ml) => addWater(ml, logicalToday)}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        isDesktop={platformInfo.runtime === 'tauri-v2'}
        onClose={() => setShortcutsOpen(false)}
      />

      <SundayResetModal
        open={sundayResetOpen}
        state={state}
        logicalToday={logicalToday}
        onClose={() => setSundayResetOpen(false)}
        onMoveTaskToDate={(taskId, targetDate) => {
          const now = new Date().toISOString();
          snd('tick');
          setState((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId ? { ...t, scheduledDate: targetDate, updatedAt: now } : t
            ),
          }));
          showToast('Moved task to tomorrow');
        }}
        onDropTask={deleteTask}
        onAddNextWeekPriority={(title) => {
          const tomorrowDate = new Date(`${logicalToday}T12:00:00`);
          tomorrowDate.setDate(tomorrowDate.getDate() + 1);
          const pad = (n: number) => String(n).padStart(2, '0');
          const dStr = `${tomorrowDate.getFullYear()}-${pad(tomorrowDate.getMonth() + 1)}-${pad(tomorrowDate.getDate())}`;
          addTask(title, 'top', true, 45, dStr);
        }}
        onFinishReview={(northStar) => {
          snd('streak');
          setState((prev) => ({
            ...prev,
            lastWeeklyReviewAt: new Date().toISOString(),
          }));
          if (northStar) {
            addQuickNote('Weekly North Star', northStar);
          }
          showToast('Sunday Reset complete');
        }}
      />

      <FocusTimerOverlay
        open={focusSession.open}
        minimized={focusSession.minimized}
        title={focusSession.title}
        blockId={focusSession.blockId}
        initialMinutes={focusSession.minutes}
        theme={themeDef}
        shaderStyle={state.profile.shaderStyle}
        shaderSpeed={state.profile.shaderSpeed}
        onMinimize={() => setFocusSession((s) => ({ ...s, minimized: true }))}
        onRestore={() => setFocusSession((s) => ({ ...s, minimized: false }))}
        onClose={() => setFocusSession((s) => ({ ...s, open: false, minimized: false }))}
        onCompleteSession={(blkId) => {
          snd('streak');
          if (blkId) {
            const target = state.timeBlocks.find((b) => b.id === blkId);
            if (target && !target.isCompleted) {
              toggleBlockComplete(blkId);
            }
          }
          showToast('Focus session complete');
          void sendDesktopNotification(
            'Focus session complete',
            `${focusSession.title} finished. Time for a short break.`
          );
        }}
      />

      {/* Floating spring toast notification with optional Undo action */}
      {toastNode}
    </div>
  );
}

export default App;
