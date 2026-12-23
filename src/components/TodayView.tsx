import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Flame,
  GripVertical,
  Hash,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { formatHumanDate } from '../lib/date';
import { getDailyQuote } from '../lib/quotes';
import { computeHabitStreak, isHabitScheduledForDate } from '../lib/streaks';
import type { ThemeDefinition } from '../lib/themes';
import type {
  DailyJournal,
  DayPillarStatus,
  Habit,
  HabitLog,
  PlannerState,
  Priority,
  Task,
  TimeBlock,
} from '../types/planner';
import { SleepEvilChart } from './EvilChartsCards';
import { FocusOrb } from './FocusOrb';
import { GardenHeroBanner } from './GardenHeroBanner';
import { LiquidWaterCard } from './LiquidWaterCard';
import { MagneticButton, PillGlideGroup } from './MicroInteractions';
import { QuickNotesPanel } from './QuickNotesPanel';
import { SpotlightCard } from './SpotlightCard';
import { TimeBlockTimeline } from './TimeBlockTimeline';

interface TodayViewProps {
  state: PlannerState;
  theme: ThemeDefinition;
  selectedDate: string;
  logicalToday: string;
  pillars: DayPillarStatus;
  dayClosedStreak: number;
  hydrationStreak: number;
  onChangeDate: (date: string) => void;
  onAddTask: (title: string, priority: Priority, isTopThree: boolean, estMin?: number) => void;
  onToggleTask: (id: string) => void;
  onToggleTopThree: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onAddSubtask: (taskId: string, title: string) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onDeleteSubtask: (taskId: string, subtaskId: string) => void;
  onAddTaskTag: (taskId: string, tag: string) => void;
  onRemoveTaskTag: (taskId: string, tag: string) => void;
  onReorderTasks: (orderedIds: string[]) => void;
  onRolloverTasks: (ids: string[]) => void;
  onCreateBlock: (input: {
    title: string;
    startMin: number;
    durationMin: number;
    taskId?: string;
    color?: string;
  }) => void;
  onUpdateBlock: (id: string, patch: Partial<TimeBlock>) => void;
  onDeleteBlock: (id: string) => void;
  onToggleBlockComplete: (id: string) => void;
  onStartFocus: (block: TimeBlock) => void;
  canPushToCalendar?: boolean;
  onPushBlockToCalendar?: (block: TimeBlock) => void;
  onToggleHabit: (habit: Habit, date: string) => void;
  onIncrementHabit: (habit: Habit, date: string, delta: number) => void;
  onManageHabits?: () => void;
  onAdjustBookPages: (bookId: string, delta: number) => void;
  onOpenShelf: () => void;
  onAddWater: (amountMl: number) => void;
  onUndoWater: () => void;
  onAddQuickNote: (body: string) => void;
  onToggleNotePin: (id: string) => void;
  onConvertNoteToTask: (id: string) => void;
  onUpdateJournal: (date: string, patch: Partial<DailyJournal>) => void;
  onOpenCloseDay: () => void;
  onOpenAllNotes: () => void;
}

const MOOD_LABELS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
const ENERGY_LABELS = ['Drained', 'Slow', 'Steady', 'High', 'Full'];

export function TodayView({
  state,
  theme,
  selectedDate,
  logicalToday,
  pillars,
  dayClosedStreak,
  hydrationStreak,
  onChangeDate,
  onAddTask,
  onToggleTask,
  onToggleTopThree,
  onDeleteTask,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
  onAddTaskTag,
  onRemoveTaskTag,
  onReorderTasks,
  onRolloverTasks,
  onCreateBlock,
  onUpdateBlock,
  onDeleteBlock,
  onToggleBlockComplete,
  onStartFocus,
  canPushToCalendar = false,
  onPushBlockToCalendar,
  onToggleHabit,
  onIncrementHabit,
  onManageHabits,
  onAdjustBookPages,
  onOpenShelf,
  onAddWater,
  onUndoWater,
  onAddQuickNote,
  onToggleNotePin,
  onConvertNoteToTask,
  onUpdateJournal,
  onOpenCloseDay,
  onOpenAllNotes,
}: TodayViewProps) {
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<Priority>('medium');
  const [taskFilter, setTaskFilter] = useState<'all' | 'open' | 'done'>('all');
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [quoteOffset, setQuoteOffset] = useState(0);
  const [quoteCopied, setQuoteCopied] = useState(false);

  const dailyQuote = getDailyQuote(selectedDate, quoteOffset);

  const isToday = selectedDate === logicalToday;

  const dayTasks = state.tasks
    .filter((t) => !t.deletedAt && t.scheduledDate === selectedDate)
    .sort((a, b) => a.position - b.position);

  const allDayTags = Array.from(
    new Set(dayTasks.flatMap((t) => t.tags ?? []).filter(Boolean))
  ).sort();

  const matchesFilter = (t: Task) => {
    if (taskFilter === 'open' && t.status === 'done') return false;
    if (taskFilter === 'done' && t.status !== 'done') return false;
    if (activeTagFilter && !(t.tags ?? []).includes(activeTagFilter)) return false;
    return true;
  };

  const openCount = dayTasks.filter((t) => t.status !== 'done').length;
  const doneCount = dayTasks.filter((t) => t.status === 'done').length;

  const topThree = dayTasks.filter((t) => t.isTopThree && matchesFilter(t)).slice(0, 3);
  const backlogTasks = dayTasks.filter((t) => !t.isTopThree && matchesFilter(t));

  const overdueTasks = isToday
    ? state.tasks.filter(
        (t) =>
          !t.deletedAt &&
          t.status === 'todo' &&
          t.scheduledDate !== null &&
          t.scheduledDate < logicalToday
      )
    : [];

  const scheduledHabits = state.habits.filter((h) => isHabitScheduledForDate(h, selectedDate));
  const habitLogFor = (habitId: string): HabitLog | undefined =>
    state.habitLogs.find((l) => l.habitId === habitId && l.localDate === selectedDate);

  // Pick primary numeric habit AND link live to active Bookshelf book when present
  const readingHabit = scheduledHabits.find((h) => h.goalType === 'numeric');
  const readingLog = readingHabit ? habitLogFor(readingHabit.id) : undefined;
  const activeBook =
    state.books.find((b) => b.isActive && b.status !== 'finished') ??
    state.books.find((b) => b.status === 'reading');

  const dayWaterLogs = state.waterLogs.filter(
    (w) => !w.deletedAt && w.localDate === selectedDate
  );

  const journal = state.journals.find((j) => j.localDate === selectedDate);

  // Weighted live completion % for the OrbUI centerpiece (just like Reel 2: 20% -> 23%!)
  const taskRatio = dayTasks.length
    ? dayTasks.filter((t) => t.status === 'done').length / dayTasks.length
    : 0;
  const waterRatio = Math.min(1, pillars.waterTotalMl / Math.max(1, state.profile.waterGoalMl));
  const habitRatio = pillars.habitsTotal
    ? pillars.habitsCompleted / pillars.habitsTotal
    : 0;
  const reflRatio = pillars.reflectionDone ? 1 : 0;
  const overallPercent = Math.round(
    (taskRatio * 0.3 + waterRatio * 0.25 + habitRatio * 0.3 + reflRatio * 0.15) * 100
  );

  // Past One Line A Day memories
  const pastMemories = state.journals
    .filter((j) => j.localDate < selectedDate && j.oneLineMemory?.trim())
    .sort((a, b) => b.localDate.localeCompare(a.localDate))
    .slice(0, 2);

  const shiftDate = (delta: number) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const next = new Date(y, m - 1, d + delta, 12, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    onChangeDate(`${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`);
  };

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    onAddTask(newTaskTitle.trim(), newTaskPriority, newTaskPriority === 'top', 30);
    setNewTaskTitle('');
    setNewTaskPriority('medium');
  };

  const handleTaskDrop = (targetTaskId: string) => {
    if (!draggingTaskId || draggingTaskId === targetTaskId) {
      setDraggingTaskId(null);
      setDropTargetId(null);
      return;
    }
    const ordered = dayTasks.map((t) => t.id);
    const fromIdx = ordered.indexOf(draggingTaskId);
    const toIdx = ordered.indexOf(targetTaskId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggingTaskId(null);
      setDropTargetId(null);
      return;
    }
    const [moved] = ordered.splice(fromIdx, 1);
    ordered.splice(toIdx, 0, moved);
    onReorderTasks(ordered);
    setDraggingTaskId(null);
    setDropTargetId(null);
  };

  const renderTaskRow = (task: Task) => {
    const done = task.status === 'done';
    const expanded = expandedTaskId === task.id;
    const subtasks = task.subtasks ?? [];
    const subDone = subtasks.filter((s) => s.done).length;
    const tags = task.tags ?? [];
    const isDropTarget = dropTargetId === task.id && draggingTaskId !== task.id;

    return (
      <div
        key={task.id}
        draggable
        onDragStart={(e) => {
          setDraggingTaskId(task.id);
          e.dataTransfer.setData('application/slate-task', JSON.stringify(task));
          e.dataTransfer.setData('application/slate-task-reorder', task.id);
          e.dataTransfer.effectAllowed = 'copyMove';
        }}
        onDragEnd={() => {
          setDraggingTaskId(null);
          setDropTargetId(null);
        }}
        onDragOver={(e) => {
          if (draggingTaskId && draggingTaskId !== task.id) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            if (dropTargetId !== task.id) setDropTargetId(task.id);
          }
        }}
        onDragLeave={() => {
          if (dropTargetId === task.id) setDropTargetId(null);
        }}
        onDrop={(e) => {
          if (e.dataTransfer.types.includes('application/slate-task-reorder') || draggingTaskId) {
            e.preventDefault();
            e.stopPropagation();
            handleTaskDrop(task.id);
          }
        }}
        className={`group rounded-xl border px-2.5 py-2 transition ${
          isDropTarget
            ? 'border-t-2 border-t-accent border-accent/60 bg-accent-soft/30'
            : task.isTopThree
            ? 'border-accent/35 bg-accent-soft/45'
            : 'border-border/70 bg-bg/65 hover:border-accent/35'
        } ${done ? 'opacity-65' : ''} ${draggingTaskId === task.id ? 'opacity-45' : ''}`}
      >
        <div className="flex items-center gap-2">
          <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-muted/40 group-hover:text-muted" />
          <button
            type="button"
            onClick={() => onToggleTask(task.id)}
            className="shrink-0 text-muted transition hover:text-accent active:scale-90"
          >
            {done ? (
              <motion.span
                initial={{ scale: 0.7 }}
                animate={{ scale: 1 }}
                className="flex h-4 w-4 items-center justify-center rounded-full bg-success text-bg"
              >
                <Check className="h-3 w-3 stroke-[3]" />
              </motion.span>
            ) : (
              <Circle className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setExpandedTaskId(expanded ? null : task.id)}
            className="min-w-0 flex-1 text-left"
            title="Expand subtasks & tags"
          >
            <div
              className={`truncate text-xs font-medium ${
                done ? 'text-muted line-through' : 'text-text'
              }`}
            >
              {task.title}
            </div>
            {(subtasks.length > 0 || tags.length > 0) && (
              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                {subtasks.length > 0 && (
                  <span className="tabular rounded bg-surface-2/80 px-1.5 py-0.5 text-[9px] font-semibold text-muted">
                    {subDone}/{subtasks.length} steps
                  </span>
                )}
                {tags.slice(0, 3).map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-accent-soft/80 px-1.5 py-0.5 text-[9px] font-medium text-accent"
                  >
                    #{tag}
                  </span>
                ))}
                {tags.length > 3 && (
                  <span className="text-[9px] text-muted">+{tags.length - 3}</span>
                )}
              </div>
            )}
          </button>
          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={() => setExpandedTaskId(expanded ? null : task.id)}
              className={`rounded-lg p-1.5 transition hover:bg-surface-2 active:scale-90 ${expanded ? 'text-accent' : 'text-muted'}`}
              title="Subtasks & tags"
            >
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={() => onToggleTopThree(task.id)}
              className={`rounded-lg p-1.5 transition hover:bg-surface-2 active:scale-90 ${task.isTopThree ? 'text-accent' : 'text-muted'}`}
              title={task.isTopThree ? 'Remove from Top 3' : 'Pin to Top 3'}
            >
              <Star className={`h-3.5 w-3.5 ${task.isTopThree ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() =>
                onCreateBlock({
                  title: task.title,
                  startMin: state.profile.workdayStartHour * 60 + 240,
                  durationMin: task.estimatedMinutes || 45,
                  taskId: task.id,
                  color: task.isTopThree ? 'accent' : 'water',
                })
              }
              className="rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-water active:scale-90"
              title="Send to timeline"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteTask(task.id)}
              className="rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-danger active:scale-90"
              title="Delete task"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-2.5 space-y-2.5 border-t border-border/50 pt-2.5 pl-6">
                {/* Subtasks */}
                <div className="space-y-1">
                  {subtasks.map((st) => (
                    <div key={st.id} className="group/sub flex items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onToggleSubtask(task.id, st.id)}
                        className="shrink-0 text-muted hover:text-accent"
                      >
                        {st.done ? (
                          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-success text-bg">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                          </span>
                        ) : (
                          <span className="block h-3.5 w-3.5 rounded-sm border border-muted/60" />
                        )}
                      </button>
                      <span
                        className={`min-w-0 flex-1 truncate ${
                          st.done ? 'text-muted line-through' : 'text-text/90'
                        }`}
                      >
                        {st.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteSubtask(task.id, st.id)}
                        className="rounded p-0.5 text-muted opacity-0 transition hover:text-danger group-hover/sub:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = (subtaskDrafts[task.id] ?? '').trim();
                      if (!val) return;
                      onAddSubtask(task.id, val);
                      setSubtaskDrafts((p) => ({ ...p, [task.id]: '' }));
                    }}
                    className="flex gap-1 pt-0.5"
                  >
                    <input
                      value={subtaskDrafts[task.id] ?? ''}
                      onChange={(e) =>
                        setSubtaskDrafts((p) => ({ ...p, [task.id]: e.target.value }))
                      }
                      placeholder="+ Add subtask..."
                      className="input-field py-1 text-[11px]"
                    />
                    <button
                      type="submit"
                      className="rounded-lg border border-border/70 bg-bg/60 px-2 text-[10px] font-semibold text-muted hover:text-accent"
                    >
                      Add
                    </button>
                  </form>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap items-center gap-1">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-medium text-accent"
                    >
                      #{tag}
                      <button
                        type="button"
                        onClick={() => onRemoveTaskTag(task.id, tag)}
                        className="hover:text-danger"
                        aria-label={`Remove tag ${tag}`}
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </span>
                  ))}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const raw = (tagDrafts[task.id] ?? '')
                        .trim()
                        .toLowerCase()
                        .replace(/^#/, '')
                        .replace(/\s+/g, '-');
                      if (!raw) return;
                      onAddTaskTag(task.id, raw);
                      setTagDrafts((p) => ({ ...p, [task.id]: '' }));
                    }}
                    className="inline-flex items-center gap-1"
                  >
                    <Hash className="h-3 w-3 text-muted" />
                    <input
                      value={tagDrafts[task.id] ?? ''}
                      onChange={(e) =>
                        setTagDrafts((p) => ({ ...p, [task.id]: e.target.value }))
                      }
                      placeholder="tag"
                      className="w-20 rounded-lg border border-border/60 bg-bg/60 px-1.5 py-0.5 text-[10px] text-text placeholder:text-muted focus:border-accent focus:outline-none"
                    />
                  </form>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4 pb-8">
      {/* Reel 1 Living Paper Shader Sky Hero Banner with Blooming Flowers */}
      <GardenHeroBanner
        displayName={state.profile.displayName}
        dateStr={selectedDate}
        isToday={isToday}
        habitsCompleted={pillars.habitsCompleted}
        habitsTotal={pillars.habitsTotal}
        theme={theme}
        intention={journal?.morningIntention ?? ''}
        onEditIntention={(morningIntention) =>
          onUpdateJournal(selectedDate, { morningIntention })
        }
        onOpenCloseDay={onOpenCloseDay}
        dayClosed={Boolean(journal?.dayClosedAt)}
      />

      {/* Overdue rollover bar */}
      {overdueTasks.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-warn/35 bg-warn/10 px-4 py-2 text-xs backdrop-blur-md">
          <span className="flex items-center gap-2">
            <RotateCcw className="h-3.5 w-3.5 text-warn" />
            <strong>{overdueTasks.length}</strong> unfinished task(s) from earlier days.
          </span>
          <button
            type="button"
            onClick={() => onRolloverTasks(overdueTasks.map((t) => t.id))}
            className="rounded-lg bg-warn px-3 py-1 font-semibold text-bg transition hover:brightness-110"
          >
            Roll into Today
          </button>
        </div>
      )}

      {/* Top Bento Row (Reel 2 OS metrics): Orb Overview, Liquid Water, Sleep EvilChart, Reading Stepper */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: OrbUI Daily Focus Ring + Date Switcher */}
        <SpotlightCard className="flex flex-col justify-between p-4" delay={0.02}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Daily Pulse
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftDate(-1)}
                className="rounded-lg border border-border/80 bg-bg/70 p-1 text-muted hover:text-text"
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => shiftDate(1)}
                className="rounded-lg border border-border/80 bg-bg/70 p-1 text-muted hover:text-text"
              >
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-4">
            <FocusOrb
              percent={overallPercent}
              size={84}
              primaryColor={theme.accentHex}
              secondaryColor={theme.accent2Hex}
            >
              <span className="metric-value text-2xl font-bold">{overallPercent}%</span>
              <span className="mt-0.5 text-[9px] uppercase tracking-wider text-muted">
                today
              </span>
            </FocusOrb>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-1 text-xs font-semibold">
                <Flame className="h-3.5 w-3.5 text-accent" />
                <span className="tabular">{dayClosedStreak}d Day Closed</span>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10px]">
                <span
                  className={`rounded-md px-1.5 py-0.5 text-center font-medium ${
                    pillars.topThreeDone ? 'bg-success/15 text-success' : 'bg-surface-2 text-muted'
                  }`}
                >
                  Top 3 · {pillars.topThreeCount}/{pillars.topThreeTotal}
                </span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-center font-medium ${
                    pillars.hydrationDone ? 'bg-water/15 text-water' : 'bg-surface-2 text-muted'
                  }`}
                >
                  H₂O {Math.round(waterRatio * 100)}%
                </span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-center font-medium ${
                    pillars.habitsDone ? 'bg-success/15 text-success' : 'bg-surface-2 text-muted'
                  }`}
                >
                  Habits {pillars.habitsCompleted}/{pillars.habitsTotal}
                </span>
                <span
                  className={`rounded-md px-1.5 py-0.5 text-center font-medium ${
                    pillars.reflectionDone ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted'
                  }`}
                >
                  {pillars.reflectionDone ? 'Closed ✓' : 'Open'}
                </span>
              </div>
            </div>
          </div>
        </SpotlightCard>

        {/* Card 2: Liquid Water Bottle Gauge */}
        <LiquidWaterCard
          logs={dayWaterLogs}
          goalMl={state.profile.waterGoalMl}
          unit={state.profile.waterUnit}
          presetsMl={state.profile.waterPresetsMl}
          streakCount={hydrationStreak}
          waterColor={theme.waterHex}
          onAddWater={onAddWater}
          onUndoLast={onUndoWater}
        />

        {/* Card 3: EvilCharts 7-Day Sleep Bar Chart */}
        <SleepEvilChart
          state={state}
          today={logicalToday}
          accentHex={theme.accentHex}
          accent2Hex={theme.accent2Hex}
          waterHex={theme.waterHex}
        />

        {/* Card 4: Reading / Active Bookshelf Book Stepper */}
        <SpotlightCard className="flex flex-col justify-between p-4" delay={0.1}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <button
                type="button"
                onClick={onOpenShelf}
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted transition hover:text-accent"
              >
                <BookOpen className="h-3.5 w-3.5 text-accent" /> Active Read
              </button>
              <div className="mt-1 truncate font-serif text-lg font-semibold leading-tight">
                {activeBook?.title ?? readingHabit?.title ?? 'Reading log'}
              </div>
              {activeBook && (
                <div className="truncate text-[10px] text-muted">{activeBook.author}</div>
              )}
            </div>
            {activeBook ? (
              <span className="tabular shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                {activeBook.pagesRead}/{activeBook.totalPages}p
              </span>
            ) : readingHabit ? (
              <span className="tabular rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                {readingLog?.value ?? 0}/{readingHabit.goalValue} {readingHabit.unit}
              </span>
            ) : null}
          </div>

          {activeBook || readingHabit ? (
            <div className="space-y-3">
              <div className="surface-well h-2 w-full overflow-hidden rounded-full">
                <motion.div
                  initial={false}
                  animate={{
                    width: `${Math.min(
                      100,
                      activeBook
                        ? (activeBook.pagesRead / Math.max(1, activeBook.totalPages)) * 100
                        : ((readingLog?.value ?? 0) / Math.max(1, readingHabit?.goalValue ?? 1)) * 100
                    )}%`,
                  }}
                  transition={{ type: 'spring', stiffness: 180, damping: 20 }}
                  className="h-full rounded-full bg-accent"
                  style={{ boxShadow: `0 0 10px ${theme.accentHex}77` }}
                />
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[-5, -1, 1, 5].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => {
                      if (activeBook) onAdjustBookPages(activeBook.id, delta);
                      if (readingHabit) onIncrementHabit(readingHabit, selectedDate, delta);
                    }}
                    className="tabular rounded-xl border border-border/60 bg-bg/50 py-1.5 text-xs font-semibold text-text transition hover:border-accent/50 hover:bg-accent-soft hover:text-accent active:scale-95"
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted">
              Add a book inside Shelf to track pages right from Today.
            </p>
          )}
        </SpotlightCard>
      </div>

      {/* Reel 1 Glassmorphic Habit Bloom Grid with dot milestones & lightning streaks */}
      <SpotlightCard className="p-4" delay={0.12}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold">Today&apos;s Habits</h2>
            <span className="tabular text-xs text-muted">
              {pillars.habitsCompleted} of {pillars.habitsTotal} done
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              {scheduledHabits.map((h) => {
                const done = Boolean(habitLogFor(h.id)?.completed);
                return (
                  <motion.span
                    key={h.id}
                    initial={false}
                    animate={{ scale: done ? 1.15 : 0.9 }}
                    className={`h-2.5 w-2.5 rounded-full transition-colors ${
                      done ? 'bg-accent shadow-sm' : 'bg-surface-2'
                    }`}
                  />
                );
              })}
            </div>
            {onManageHabits && (
              <button
                type="button"
                onClick={onManageHabits}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-muted transition hover:bg-surface-2 hover:text-text"
              >
                <Pencil className="h-3 w-3" /> Edit
              </button>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {scheduledHabits.map((habit) => {
            const log = habitLogFor(habit.id);
            const done = Boolean(log?.completed);
            const streak = computeHabitStreak(state, habit, logicalToday);
            return (
              <motion.button
                key={habit.id}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onToggleHabit(habit, selectedDate)}
                className={`flex flex-col justify-between rounded-2xl border p-3 text-left transition ${
                  done
                    ? 'border-accent/55 bg-accent-soft/65 shadow-sm'
                    : 'border-border/80 bg-bg/60 hover:border-accent/40'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full border transition ${
                      done
                        ? 'border-accent bg-accent text-accent-fg'
                        : 'border-muted/50 bg-surface'
                    }`}
                  >
                    {done && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                  <span className="tabular inline-flex items-center gap-0.5 text-[10px] font-semibold text-accent">
                    <Zap className="h-2.5 w-2.5 fill-current" />
                    {streak.current}
                  </span>
                </div>
                <div className="mt-2.5">
                  <div className={`truncate text-xs font-semibold ${done ? 'text-text' : 'text-text/90'}`}>
                    {habit.title}
                  </div>
                  <div className="tabular mt-0.5 text-[10px] text-muted">
                    {habit.goalType === 'numeric'
                      ? `${log?.value ?? 0}/${habit.goalValue} ${habit.unit}`
                      : done
                      ? 'In bloom'
                      : 'Tap to tick'}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </SpotlightCard>

      {/* Main 3-Column Bento Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Top 3 + Tasks + Mood/Energy Check-in */}
        <div className="flex flex-col gap-4 lg:col-span-4">
          <SpotlightCard className="p-4" delay={0.14}>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="h-4 w-4 fill-accent text-accent" />
                <h2 className="text-sm font-semibold">Top 3 Priorities</h2>
              </div>
              <span className="tabular text-[11px] text-muted">
                {pillars.topThreeCount}/{pillars.topThreeTotal}
              </span>
            </div>
            <div className="space-y-1.5">
              {topThree.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border py-3 text-center text-xs text-muted">
                  Star up to 3 tasks below to lock focus.
                </p>
              ) : (
                topThree.map(renderTaskRow)
              )}
            </div>

            <div className="my-3.5 border-t border-border/70" />

            <form onSubmit={handleTaskSubmit} className="mb-2.5 flex gap-1.5">
              <input
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a task..."
                className="input-field py-1.5 text-xs"
              />
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as Priority)}
                className="rounded-xl border border-border bg-bg/75 px-2 text-[11px] text-text focus:outline-none"
              >
                <option value="top">Top 3</option>
                <option value="high">High</option>
                <option value="medium">Med</option>
                <option value="low">Low</option>
              </select>
              <MagneticButton
                type="submit"
                strength={0.2}
                className="rounded-xl bg-accent px-2.5 text-accent-fg transition hover:brightness-110"
              >
                <Plus className="h-4 w-4" />
              </MagneticButton>
            </form>

            {/* All / Open / Done filter + optional tag pills */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <PillGlideGroup
                id="today-task-filter"
                value={taskFilter}
                onChange={setTaskFilter}
                className="text-[10px]"
                options={[
                  { value: 'all', label: `All (${dayTasks.length})` },
                  { value: 'open', label: `Open (${openCount})` },
                  { value: 'done', label: `Done (${doneCount})` },
                ]}
              />
            </div>

            {allDayTags.length > 0 && (
              <div className="mb-2.5 flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveTagFilter(null)}
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                    activeTagFilter === null
                      ? 'bg-accent text-accent-fg'
                      : 'bg-surface-2/80 text-muted hover:text-text'
                  }`}
                >
                  All tags
                </button>
                {allDayTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTagFilter(activeTagFilter === tag ? null : tag)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
                      activeTagFilter === tag
                        ? 'bg-accent text-accent-fg'
                        : 'bg-accent-soft/60 text-accent hover:bg-accent-soft'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              {backlogTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/60 px-3 py-3 text-left text-xs text-muted">
                  {taskFilter === 'all' && !activeTagFilter
                    ? 'Nothing else queued for this day. Add a task above when something comes up.'
                    : 'No tasks match this filter.'}
                </div>
              ) : (
                backlogTasks.map(renderTaskRow)
              )}
            </div>
          </SpotlightCard>

          {/* Reel 2 Mood & Energy Segmented Pills */}
          <SpotlightCard className="space-y-3 p-4" delay={0.16}>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Check-in
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium">Mood</span>
                <span className="text-muted">
                  {journal?.mood ? MOOD_LABELS[journal.mood - 1] : 'Pick'}
                </span>
              </div>
              <PillGlideGroup
                id="today-mood"
                value={journal?.mood ?? null}
                onChange={(val) => onUpdateJournal(selectedDate, { mood: val })}
                activePillClass="bg-accent shadow-sm"
                activeTextClass="text-accent-fg"
                className="w-full"
                options={MOOD_LABELS.map((label, idx) => ({ value: idx + 1, label }))}
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium">Energy</span>
                <span className="text-muted">
                  {journal?.energy ? ENERGY_LABELS[journal.energy - 1] : 'Pick'}
                </span>
              </div>
              <PillGlideGroup
                id="today-energy"
                value={journal?.energy ?? null}
                onChange={(val) => onUpdateJournal(selectedDate, { energy: val })}
                activePillClass="bg-water shadow-sm"
                activeTextClass="text-bg"
                className="w-full"
                options={ENERGY_LABELS.map((label, idx) => ({ value: idx + 1, label }))}
              />
            </div>
          </SpotlightCard>
        </div>

        {/* Center: Hourly Time Blocking Timeline */}
        <div className="min-h-[520px] lg:col-span-5">
          <TimeBlockTimeline
            localDate={selectedDate}
            isToday={isToday}
            startHour={state.profile.workdayStartHour}
            endHour={state.profile.workdayEndHour}
            blocks={state.timeBlocks}
            externalEvents={state.externalEvents}
            onCreateBlock={onCreateBlock}
            onUpdateBlock={onUpdateBlock}
            onDeleteBlock={onDeleteBlock}
            onToggleComplete={onToggleBlockComplete}
            onStartFocus={onStartFocus}
            canPushToCalendar={canPushToCalendar}
            onPushBlockToCalendar={onPushBlockToCalendar}
          />
        </div>

        {/* Right: Daily Quote + One Line A Day + Quick Notes Scratchpad */}
        <div className="flex flex-col gap-4 lg:col-span-3">
          <SpotlightCard className="p-4" delay={0.17}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Daily Quote
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`“${dailyQuote.text}” — ${dailyQuote.author}`);
                    setQuoteCopied(true);
                    window.setTimeout(() => setQuoteCopied(false), 1400);
                  }}
                  title="Copy quote"
                  aria-label="Copy quote"
                  className="rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-text active:scale-90"
                >
                  {quoteCopied ? (
                    <Check className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setQuoteOffset((o) => o + 1)}
                  title="Next quote"
                  aria-label="Next quote"
                  className="rounded-lg p-1.5 text-muted transition hover:bg-surface-2 hover:text-accent active:scale-90 active:rotate-90"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={`${selectedDate}-${quoteOffset}`}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22 }}
              >
                <blockquote className="font-serif text-[15px] leading-relaxed text-text">
                  &ldquo;{dailyQuote.text}&rdquo;
                </blockquote>
                <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted">
                  <span className="font-medium text-accent">{dailyQuote.author}</span>
                  {quoteOffset > 0 && (
                    <button
                      type="button"
                      onClick={() => setQuoteOffset(0)}
                      className="hover:text-text hover:underline"
                    >
                      Today&apos;s pick
                    </button>
                  )}
                </div>
              </motion.div>
            </AnimatePresence>
          </SpotlightCard>

          <SpotlightCard className="p-4" delay={0.18}>
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              One Line A Day
            </div>
            <p className="mb-2 font-serif text-sm italic text-text/90">
              What is worth remembering about today?
            </p>
            <textarea
              rows={2}
              value={journal?.oneLineMemory ?? ''}
              onChange={(e) =>
                onUpdateJournal(selectedDate, { oneLineMemory: e.target.value })
              }
              placeholder="A quiet moment, a win, a lesson..."
              className="input-field resize-none text-xs"
            />
            {pastMemories.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-border/60 pt-2.5">
                {pastMemories.map((entry) => (
                  <div key={entry.id} className="text-[11px]">
                    <span className="tabular font-semibold text-accent">
                      {formatHumanDate(entry.localDate, logicalToday)}
                    </span>
                    <p className="text-muted">{entry.oneLineMemory}</p>
                  </div>
                ))}
              </div>
            )}
          </SpotlightCard>

          <QuickNotesPanel
            notes={state.quickNotes}
            onAddNote={onAddQuickNote}
            onTogglePin={onToggleNotePin}
            onConvertToTask={onConvertNoteToTask}
            onOpenAllNotes={onOpenAllNotes}
          />
        </div>
      </div>
    </div>
  );
}
