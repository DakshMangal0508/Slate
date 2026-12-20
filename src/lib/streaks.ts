import type {
  DayPillarStatus,
  Habit,
  PlannerState,
  StreakKey,
  StreakSummary,
} from '../types/planner';
import { addDays, getDayOfWeek } from './date';

export function isHabitScheduledForDate(habit: Habit, dateStr: string): boolean {
  if (habit.archivedAt) return false;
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

export function getDayPillarStatus(state: PlannerState, dateStr: string): DayPillarStatus {
  const dayTasks = state.tasks.filter(
    (t) => !t.deletedAt && t.scheduledDate === dateStr && t.status !== 'cancelled'
  );
  const topThree = dayTasks.filter((t) => t.isTopThree);
  const topThreeDoneCount = topThree.filter((t) => t.status === 'done').length;
  const topThreeDone = topThree.length > 0 && topThreeDoneCount === topThree.length;

  const waterTotalMl = state.waterLogs
    .filter((w) => !w.deletedAt && w.localDate === dateStr)
    .reduce((sum, w) => sum + w.amountMl, 0);
  const hydrationDone = waterTotalMl >= state.profile.waterGoalMl;

  const scheduledHabits = state.habits.filter((h) => isHabitScheduledForDate(h, dateStr));
  const completedHabits = scheduledHabits.filter((h) =>
    state.habitLogs.some((l) => l.habitId === h.id && l.localDate === dateStr && l.completed)
  ).length;
  const habitsDone =
    scheduledHabits.length > 0 ? completedHabits >= Math.ceil(scheduledHabits.length * 0.75) : true;

  const journal = state.journals.find((j) => j.localDate === dateStr);
  const reflectionDone = Boolean(
    journal?.dayClosedAt || journal?.eveningWins?.trim() || journal?.mood
  );
  const planningRitualDone = topThree.length > 0 && reflectionDone;

  const focusBlockDone = state.timeBlocks.some(
    (b) => !b.deletedAt && b.localDate === dateStr && b.isFocusBlock && b.isCompleted
  );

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

interface StreakCalcResult {
  current: number;
  longest: number;
  qualifiedToday: boolean;
  freezeUsedDates: string[];
  lastQualifiedDate: string | null;
}

/**
 * Deterministic streak calculator with optional weekly grace freeze support.
 * Going back 120 days keeps recomputation instant even after offline edits.
 */
function calculateStreak(
  today: string,
  qualifiesFn: (dateStr: string) => boolean,
  freezesAvailable: number
): StreakCalcResult {
  const lookbackDays = 120;
  const qualifiedDates = new Set<string>();
  let lastQualifiedDate: string | null = null;

  for (let i = lookbackDays - 1; i >= 0; i--) {
    const d = addDays(today, -i);
    if (qualifiesFn(d)) {
      qualifiedDates.add(d);
      lastQualifiedDate = d;
    }
  }

  // Compute longest streak over lookback window (strict consecutive days)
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

  // Compute current streak ending today (or yesterday if today isn't done yet!)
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
      current += 1;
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
  const cache = new Map<string, DayPillarStatus>();
  const statusFor = (d: string) => {
    const existing = cache.get(d);
    if (existing) return existing;
    const computed = getDayPillarStatus(state, d);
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
  const completedToday = state.habitLogs.some(
    (l) => l.habitId === habit.id && l.localDate === today && l.completed
  );
  let longest = 0;
  let running = 0;

  for (let i = 90; i >= 0; i--) {
    const d = addDays(today, -i);
    if (!isHabitScheduledForDate(habit, d)) continue;
    const done = state.habitLogs.some(
      (l) => l.habitId === habit.id && l.localDate === d && l.completed
    );
    if (done) {
      running += 1;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  let current = 0;
  let cursor = completedToday ? today : addDays(today, -1);
  for (let i = 0; i < 90; i++) {
    if (isHabitScheduledForDate(habit, cursor)) {
      const done = state.habitLogs.some(
        (l) => l.habitId === habit.id && l.localDate === cursor && l.completed
      );
      if (done) {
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
  const totalDays = weeks * 7;
  const cells: HeatmapCell[] = [];
  for (let i = totalDays - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const status = getDayPillarStatus(state, date);
    const level = Math.min(4, status.pillarsCompleted) as 0 | 1 | 2 | 3 | 4;
    cells.push({
      date,
      level,
      summary: `${status.pillarsCompleted}/4 pillars · ${status.topThreeCount}/${status.topThreeTotal} Top-3 · ${status.habitsCompleted}/${status.habitsTotal} habits`,
    });
  }
  return cells;
}
