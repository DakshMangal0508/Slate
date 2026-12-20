import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { BookshelfView } from './components/BookshelfView';
import { CloseDayModal } from './components/CloseDayModal';
import { FocusMapView } from './components/FocusMapView';
import { FocusTimerOverlay } from './components/FocusTimerOverlay';
import { HabitsStreaksView } from './components/HabitsStreaksView';
import { JournalView } from './components/JournalView';
import { SkeletonHandoff } from './components/MicroInteractions';
import { NotesView } from './components/NotesView';
import { QuickCaptureModal } from './components/QuickCaptureModal';
import { SettingsView } from './components/SettingsView';
import { ShaderBackdrop } from './components/ShaderBackdrop';
import { SundayResetModal } from './components/SundayResetModal';
import { TemplatesView } from './components/TemplatesView';
import { TodayView } from './components/TodayView';
import { TopNavBar } from './components/TopNavBar';
import { WeekView } from './components/WeekView';
import { createId, getLogicalDate } from './lib/date';
import { playSound } from './lib/sounds';
import { buildSeedState, loadState, saveState } from './lib/storage';
import { computeAllStreaks, getDayPillarStatus } from './lib/streaks';
import { isSupabaseConfigured } from './lib/supabase';
import { applyTheme, getThemeDef } from './lib/themes';
import { getPlatformInfo, type PlatformInfo } from './platform/bridge';
import type {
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
  const logicalToday = getLogicalDate(new Date(), state.profile.dayStartHour);
  const [selectedDate, setSelectedDate] = useState(logicalToday);
  const [activeView, setActiveView] = useState<NavView>('today');
  const [closeDayOpen, setCloseDayOpen] = useState(false);
  const [sundayResetOpen, setSundayResetOpen] = useState(false);
  const [quickCaptureOpen, setQuickCaptureOpen] = useState(false);
  const [focusSession, setFocusSession] = useState<{
    open: boolean;
    minimized: boolean;
    title: string;
    blockId?: string;
    minutes: number;
  }>({ open: false, minimized: false, title: 'Deep Work Sprint', minutes: 25 });
  const [toast, setToast] = useState<string | null>(null);
  const [platformInfo, setPlatformInfo] = useState<PlatformInfo>({
    os: 'web',
    arch: 'browser',
    runtime: 'web',
  });

  const themeDef = useMemo(
    () => getThemeDef(state.profile.theme),
    [state.profile.theme]
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? null : cur));
    }, 2200);
  };

  useEffect(() => {
    applyTheme(state.profile.theme);
  }, [state.profile.theme]);

  // Apply live glass card opacity slider token
  useEffect(() => {
    document.documentElement.style.setProperty(
      '--glass-alpha',
      String(state.profile.glassOpacity ?? 0.38)
    );
  }, [state.profile.glassOpacity]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    getPlatformInfo().then(setPlatformInfo);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickCaptureOpen((open) => !open);
      } else if (e.key === 'Escape') {
        setQuickCaptureOpen(false);
        setCloseDayOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const streaks = useMemo(
    () => computeAllStreaks(state, logicalToday),
    [state, logicalToday]
  );
  const dayClosedStreak = streaks.find((s) => s.key === 'day_closed');
  const hydrationStreak = streaks.find((s) => s.key === 'hydration')?.current ?? 0;

  const pillars = useMemo(
    () => getDayPillarStatus(state, selectedDate),
    [state, selectedDate]
  );

  const snd = (kind: Parameters<typeof playSound>[0]) =>
    playSound(kind, state.profile.soundEnabled);

  // Handlers
  const updateProfile = (patch: Partial<Profile>) => {
    const updatedAt = new Date().toISOString();
    if (patch.theme) snd('switch');
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch, updatedAt },
      outbox: enqueue(prev, 'profiles', prev.profile.id, 'upsert', { ...patch, updatedAt }),
    }));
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
    snd('tick');
    setState((prev) => {
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return prev;
      const count = prev.tasks.filter(
        (t) => !t.deletedAt && t.scheduledDate === target.scheduledDate && t.isTopThree
      ).length;
      if (!target.isTopThree && count >= 3) {
        showToast('Top 3 is full (max 3 tasks)');
        return prev;
      }
      return {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, isTopThree: !t.isTopThree, updatedAt: now } : t
        ),
      };
    });
  };

  const deleteTask = (id: string) => {
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, deletedAt: now } : t)),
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
    setState((prev) => ({
      ...prev,
      timeBlocks: prev.timeBlocks.map((b) => (b.id === id ? { ...b, deletedAt: now } : b)),
    }));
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
    if (becomingDone) showToast(`${habit.title} — in bloom 🌸`);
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
          showToast(`${habit.title} target reached ✨`);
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
      showToast('Hydration goal reached! 💧');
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
      showToast('Day closed & streak updated ✨');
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
          showToast(`Finished "${b.title}"! 🎉`);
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
    setState((prev) => ({
      ...prev,
      books: prev.books.filter((b) => b.id !== id),
    }));
    showToast('Removed book from Shelf');
  };

  const resetDemoData = () => {
    const fresh = buildSeedState();
    setState(fresh);
    setSelectedDate(getLogicalDate(new Date(), fresh.profile.dayStartHour));
    showToast('Demo data reset');
  };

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
      <div className="canvas-grid pointer-events-none fixed inset-0 z-0 opacity-60" />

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
                onToggleHabit={toggleHabit}
                onIncrementHabit={incrementHabit}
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
                onUpdateProfile={updateProfile}
                onResetDemoData={resetDemoData}
              />
            )}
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
          showToast('Sunday Reset complete — ready for the week! ✨');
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
          showToast('Focus session complete — streak locked! ✨');
        }}
      />

      {/* Floating spring toast notification (Reel 1 "Added..." + transitions.dev) */}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 450, damping: 30 }}
              className="rounded-full border border-accent/40 bg-surface/90 px-4 py-2 text-xs font-semibold text-text shadow-lg backdrop-blur-xl"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export default App;
