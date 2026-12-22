import type {
  DayPillarStatus,
  Habit,
  PlannerState,
  StreakKey,
  StreakSummary,
} from '../types/planner';
import { addDays, getDayOfWeek } from './date';

export function isHabitScheduledForDate(habit: Habit, dateStr: string): boolean {
  const createdDate = habit.createdAt ? habit.createdAt.slice(0, 10) : null;
  if (createdDate && dateStr < createdDate) return false;
  if (habit.archivedAt && dateStr >= habit.archivedAt.slice(0, 10)) return false;
  if (habit.scheduleType === 'daily' || habit.scheduleType === 'weekly_target') return true;
  if (habit.scheduleType === 'weekdays') {
    const dow = getDayOfWeek(dateStr);
    if (habit.daysOfWeek && habit.daysOfWeek.length > 0) {
      return habit.daysOfWeek.includes(dow);
    }
    return dow >= 1 && dow <= 5;
  }
  return true;
}

interface IndexedPlannerSlices {
  tasksByDate: Map<string, PlannerState['tasks']>;
  waterByDate: Map<string, number>;
  habitDoneByDate: Map<string, Set<string>>;
  journalsByDate: Map<string, PlannerState['journals'][number]>;
  focusDoneDates: Set<string>;
  habits: Habit[];
  waterGoalMl: number;
}

function indexStateSlices(state: PlannerState): IndexedPlannerSlices {
  const tasksByDate = new Map<string, PlannerState['tasks']>();
  for (const t of state.tasks) {
    if (t.deletedAt || !t.scheduledDate || t.status === 'cancelled') continue;
    const arr = tasksByDate.get(t.scheduledDate);
    if (arr) arr.push(t);
    else tasksByDate.set(t.scheduledDate, [t]);
  }

  const waterByDate = new Map<string, number>();
  for (const w of state.waterLogs) {
    if (w.deletedAt) continue;
    waterByDate.set(w.localDate, (waterByDate.get(w.localDate) ?? 0) + w.amountMl);
  }

  const habitDoneByDate = new Map<string, Set<string>>();
  for (const l of state.habitLogs) {
    if (!l.completed) continue;
    let set = habitDoneByDate.get(l.localDate);
    if (!set) {
      set = new Set();
      habitDoneByDate.set(l.localDate, set);
    }
    set.add(l.habitId);
  }

  const journalsByDate = new Map<string, PlannerState['journals'][number]>();
  for (const j of state.journals) {
    journalsByDate.set(j.localDate, j);
  }

  const focusDoneDates = new Set<string>();
  for (const b of state.timeBlocks) {
    if (!b.deletedAt && b.isFocusBlock && b.isCompleted) {
      focusDoneDates.add(b.localDate);
    }
  }

  return {
    tasksByDate,
    waterByDate,
    habitDoneByDate,
    journalsByDate,
    focusDoneDates,
    habits: state.habits,
    waterGoalMl: state.profile.waterGoalMl,
  };
}

function getIndexedDayPillarStatus(idx: IndexedPlannerSlices, dateStr: string): DayPillarStatus {
  const dayTasks = idx.tasksByDate.get(dateStr) ?? [];
  const topThree = dayTasks.filter((t) => t.isTopThree);
  const topThreeDoneCount = topThree.filter((t) => t.status === 'done').length;
  const topThreeDone = topThree.length > 0 && topThreeDoneCount === topThree.length;

  const waterTotalMl = idx.waterByDate.get(dateStr) ?? 0;
  const hydrationDone = waterTotalMl >= idx.waterGoalMl;

  const scheduledHabits = idx.habits.filter((h) => isHabitScheduledForDate(h, dateStr));
  const doneSet = idx.habitDoneByDate.get(dateStr);
  const completedHabits = doneSet
    ? scheduledHabits.filter((h) => doneSet.has(h.id)).length
    : 0;
  const habitsDone =
    scheduledHabits.length > 0 && completedHabits >= Math.ceil(scheduledHabits.length * 0.75);

  const journal = idx.journalsByDate.get(dateStr);
  const reflectionDone = Boolean(
    journal?.dayClosedAt || journal?.eveningWins?.trim() || journal?.mood
  );
  const planningRitualDone = topThree.length > 0 && reflectionDone;
  const focusBlockDone = idx.focusDoneDates.has(dateStr);

  const pillarsCompleted = [topThreeDone, hydrationDone, habitsDone, reflectionDone].filter(
    Boolean
  ).length;

  return {
    topThreeDone,
    topThreeCount: topThreeDoneCount,
    topThreeTotal: topThree.length,
    hydrationDone,
    waterTotalMl,
    habitsDone,
    habitsCompleted: completedHabits,
    habitsTotal: scheduledHabits.length,
    reflectionDone,
    focusBlockDone,
    planningRitualDone,
    pillarsCompleted,
    isDayClosedQualified: pillarsCompleted >= 3,
  };
}

export function getDayPillarStatus(state: PlannerState, dateStr: string): DayPillarStatus {
  return getIndexedDayPillarStatus(indexStateSlices(state), dateStr);
}

interface StreakCalcResult {
  current: number;
  longest: number;
  qualifiedToday: boolean;
  freezeUsedDates: string[];
  lastQualifiedDate: string | null;
}

/**
 * Deterministic streak calculator with optional weekly grace freeze support.
 * Freezes bridge missed days without inflating the qualified-day streak count.
 */
function calculateStreak(
  today: string,
  qualifiesFn: (dateStr: string) => boolean,
  freezesAvailable: number,
  lookbackDays = 180
): StreakCalcResult {
  const qualifiedDates = new Set<string>();
  let lastQualifiedDate: string | null = null;

  for (let i = lookbackDays - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    if (qualifiesFn(d)) {
      qualifiedDates.add(d);
      lastQualifiedDate = d;
    }
  }

  // Longest strict consecutive streak over the lookback window
  let longest = 0;
  let running = 0;
  for (let i = lookbackDays - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    if (qualifiedDates.has(d)) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  // Current streak ending today (or yesterday if today isn't completed yet).
  // Grace freezes preserve the streak across missed days without counting as completed days.
  const qualifiedToday = qualifiedDates.has(today);
  const freezeUsedDates: string[] = [];
  let freezesLeft = freezesAvailable;
  let current = 0;
  let cursor = qualifiedToday ? today : addDays(today, -1);

  for (let step = 0; step < lookbackDays; step++) {
    if (qualifiedDates.has(cursor)) {
      current += 1;
    } else if (freezesLeft > 0 && current > 0) {
      freezesLeft -= 1;
      freezeUsedDates.push(cursor);
    } else {
      break;
    }
    cursor = addDays(cursor, -1);
  }

  return {
    current,
    longest: Math.max(longest, current),
    qualifiedToday,
    freezeUsedDates,
    lastQualifiedDate,
  };
}

export function computeAllStreaks(state: PlannerState, today: string): StreakSummary[] {
  const idx = indexStateSlices(state);
  const cache = new Map<string, DayPillarStatus>();
  const statusFor = (d: string) => {
    const existing = cache.get(d);
    if (existing) return existing;
    const computed = getIndexedDayPillarStatus(idx, d);
    cache.set(d, computed);
    return computed;
  };

  const freezes = state.profile.streakFreezeBalance;

  const definitions: Array<{
    key: StreakKey;
    label: string;
    description: string;
    check: (d: string) => boolean;
  }> = [
    {
      key: 'day_closed',
      label: 'Day Closed',
      description: 'Complete at least 3 of 4 pillars (Top 3, Water, Habits, Reflection)',
      check: (d) => statusFor(d).isDayClosedQualified,
    },
    {
      key: 'planning_ritual',
      label: 'Planning Ritual',
      description: 'Set a Top-3 priority and check in with an evening reflection',
      check: (d) => statusFor(d).planningRitualDone,
    },
    {
      key: 'top_three',
      label: 'Top-3 Focus',
      description: 'Finish every task you marked as a Top-3 priority',
      check: (d) => statusFor(d).topThreeDone,
    },
    {
      key: 'hydration',
      label: 'Hydration',
      description: 'Reach your daily water intake goal',
      check: (d) => statusFor(d).hydrationDone,
    },
    {
      key: 'focus_block',
      label: 'Focus Block',
      description: 'Complete at least one scheduled deep-work time block',
      check: (d) => statusFor(d).focusBlockDone,
    },
  ];

  return definitions.map((def) => {
    const res = calculateStreak(today, def.check, freezes);
    return {
      key: def.key,
      label: def.label,
      description: def.description,
      ...res,
    };
  });
}

export function computeHabitStreak(
  state: PlannerState,
  habit: Habit,
  today: string
): { current: number; longest: number; completedToday: boolean } {
  const doneDates = new Set<string>();
  for (const l of state.habitLogs) {
    if (l.habitId === habit.id && l.completed) doneDates.add(l.localDate);
  }
  const completedToday = doneDates.has(today);
  const lookback = 180;
  let longest = 0;
  let running = 0;

  for (let i = lookback; i >= 0; i--) {
    const d = addDays(today, -i);
    if (!isHabitScheduledForDate(habit, d)) continue;
    if (doneDates.has(d)) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  let current = 0;
  let cursor = completedToday ? today : addDays(today, -1);
  for (let i = 0; i < lookback; i++) {
    if (isHabitScheduledForDate(habit, cursor)) {
      if (doneDates.has(cursor)) {
        current += 1;
      } else {
        break;
      }
    }
    cursor = addDays(cursor, -1);
  }

  return { current, longest: Math.max(longest, current), completedToday };
}

export interface HeatmapCell {
  date: string;
  level: 0 | 1 | 2 | 3 | 4;
  summary: string;
}

export function buildHeatmap(state: PlannerState, today: string, weeks = 12): HeatmapCell[] {
  const idx = indexStateSlices(state);
  const totalDays = weeks * 7;
  const cells: HeatmapCell[] = [];
  for (let i = totalDays - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const status = getIndexedDayPillarStatus(idx, date);
    const level = Math.min(4, status.pillarsCompleted) as 0 | 1 | 2 | 3 | 4;
    cells.push({
      date,
      level,
      summary: `${status.pillarsCompleted}/4 pillars · ${status.topThreeCount}/${status.topThreeTotal} Top-3 · ${status.habitsCompleted}/${status.habitsTotal} habits`,
    });
  }
  return cells;
}
