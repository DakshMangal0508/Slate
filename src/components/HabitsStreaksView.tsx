import { Check, Flame, Pencil, Plus, ShieldCheck, Trash2, Trophy, X, Zap } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { formatShortDate } from '../lib/date';
import { buildHeatmap, computeHabitStreak } from '../lib/streaks';
import type { ThemeDefinition } from '../lib/themes';
import type { Habit, HabitScheduleType, PlannerState, StreakSummary } from '../types/planner';
import { MomentumAreaChart } from './EvilChartsCards';
import { VelocityTiltCard } from './MicroInteractions';
import { SpotlightCard } from './SpotlightCard';

interface HabitsStreaksViewProps {
  state: PlannerState;
  theme: ThemeDefinition;
  logicalToday: string;
  streaks: StreakSummary[];
  onToggleHabitToday: (habit: Habit, date: string) => void;
  onAddHabit: (input: {
    title: string;
    scheduleType: HabitScheduleType;
    weeklyTarget?: number;
    goalType: 'boolean' | 'numeric';
    goalValue: number;
    unit?: string;
  }) => void;
  onUpdateHabit: (
    id: string,
    patch: {
      title: string;
      scheduleType: HabitScheduleType;
      weeklyTarget?: number;
      goalType: 'boolean' | 'numeric';
      goalValue: number;
      unit?: string;
    }
  ) => void;
  onArchiveHabit: (id: string) => void;
}

const HEATMAP_STYLES = [
  'bg-surface-2/80',
  'bg-accent/25',
  'bg-accent/45',
  'bg-accent/75',
  'bg-success',
];

export function HabitsStreaksView({
  state,
  theme,
  logicalToday,
  streaks,
  onToggleHabitToday,
  onAddHabit,
  onUpdateHabit,
  onArchiveHabit,
}: HabitsStreaksViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [scheduleType, setScheduleType] = useState<HabitScheduleType>('daily');
  const [weeklyTarget, setWeeklyTarget] = useState('4');
  const [goalType, setGoalType] = useState<'boolean' | 'numeric'>('boolean');
  const [goalValue, setGoalValue] = useState('20');
  const [unit, setUnit] = useState('min');
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const heatmap = useMemo(() => buildHeatmap(state, logicalToday, 12), [state, logicalToday]);
  const activeHabits = state.habits.filter((h) => !h.archivedAt);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setScheduleType('daily');
    setWeeklyTarget('4');
    setGoalType('boolean');
    setGoalValue('20');
    setUnit('min');
  };

  const startEdit = (habit: Habit) => {
    setEditingId(habit.id);
    setTitle(habit.title);
    setScheduleType(habit.scheduleType);
    setWeeklyTarget(String(habit.weeklyTarget ?? 4));
    setGoalType(habit.goalType);
    setGoalValue(String(habit.goalValue || 1));
    setUnit(habit.unit ?? 'min');
    window.requestAnimationFrame(() => {
      titleInputRef.current?.focus();
    });
  };

  const formatSchedule = (habit: Habit) => {
    if (habit.scheduleType === 'daily') return 'Every day';
    if (habit.scheduleType === 'weekdays') return 'Weekdays';
    return `${habit.weeklyTarget ?? 4}x / week`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const payload = {
      title: title.trim(),
      scheduleType,
      weeklyTarget:
        scheduleType === 'weekly_target'
          ? Math.min(7, Math.max(1, Number(weeklyTarget) || 4))
          : undefined,
      goalType,
      goalValue: goalType === 'numeric' ? Math.max(1, Number(goalValue) || 1) : 1,
      unit: goalType === 'numeric' ? unit.trim() || 'units' : undefined,
    };
    if (editingId) {
      onUpdateHabit(editingId, payload);
      resetForm();
    } else {
      onAddHabit(payload);
      setTitle('');
    }
  };

  return (
    <div className="space-y-5 overflow-y-auto pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Habits &amp; Streaks</h1>
          <p className="mt-0.5 text-sm text-muted">
            Track daily consistency, freezes, and 12-week completion history.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-border/85 bg-surface/75 px-3.5 py-2 text-xs backdrop-blur-xl">
          <ShieldCheck className="h-4 w-4 text-water" />
          <span className="text-muted">Streak freezes:</span>
          <span className="tabular font-bold text-text">{state.profile.streakFreezeBalance}</span>
        </div>
      </header>

      {/* Multi-Dimensional Streak Cards with Velocity Tilt */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {streaks.map((s, idx) => (
          <VelocityTiltCard key={s.key} maxTilt={7}>
            <SpotlightCard delay={idx * 0.04} className="flex h-full flex-col justify-between p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-text">{s.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    s.qualifiedToday
                      ? 'bg-success/15 text-success'
                      : 'bg-surface-2 text-muted'
                  }`}
                >
                  {s.qualifiedToday ? 'Locked' : 'Open'}
                </span>
              </div>
              <div className="my-3 flex items-baseline gap-1.5">
                <Flame className={`h-5 w-5 ${s.current > 0 ? 'text-accent' : 'text-muted/40'}`} />
                <span className="tabular text-3xl font-bold tracking-tight">{s.current}</span>
                <span className="text-xs text-muted">days</span>
              </div>
              <p className="text-[11px] leading-relaxed text-muted">{s.description}</p>
              <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-[10px] text-muted">
                <span className="flex items-center gap-1 tabular">
                  <Trophy className="h-3 w-3 text-warn" /> Best {s.longest}d
                </span>
                {s.freezeUsedDates.length > 0 && (
                  <span className="text-water">{s.freezeUsedDates.length} freeze used</span>
                )}
              </div>
            </SpotlightCard>
          </VelocityTiltCard>
        ))}
      </section>

      {/* EvilCharts Area Chart + 12-week Heatmap side by side */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <MomentumAreaChart
            state={state}
            today={logicalToday}
            accentHex={theme.accentHex}
            accent2Hex={theme.accent2Hex}
            waterHex={theme.waterHex}
          />
        </div>
        <SpotlightCard className="p-4 lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                12-Week Pillar Heatmap
              </div>
              <div className="text-xs text-muted">Top 3 · Water · Habits · Reflection</div>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-muted">
              <span>0</span>
              {HEATMAP_STYLES.map((cls, idx) => (
                <span key={idx} className={`h-3 w-3 rounded-[3px] ${cls}`} />
              ))}
              <span>4</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {heatmap.map((cell) => (
              <div
                key={cell.date}
                title={`${formatShortDate(cell.date)} — ${cell.summary}`}
                className={`h-5 w-5 rounded-md border border-white/5 transition hover:scale-110 ${
                  HEATMAP_STYLES[cell.level]
                }`}
              />
            ))}
          </div>
        </SpotlightCard>
      </section>

      {/* Habits Management */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SpotlightCard className="p-5 lg:col-span-8">
          <h2 className="mb-3 text-sm font-semibold">Active Habits ({activeHabits.length})</h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {activeHabits.map((habit) => {
              const streak = computeHabitStreak(state, habit, logicalToday);
              const isEditing = editingId === habit.id;
              return (
                <div
                  key={habit.id}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 transition ${
                    isEditing
                      ? 'border-accent/65 bg-accent-soft/25'
                      : 'border-border/75 bg-bg/65'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleHabitToday(habit, logicalToday)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                        streak.completedToday
                          ? 'border-accent bg-accent text-accent-fg'
                          : 'border-muted/50 bg-surface'
                      }`}
                    >
                      {streak.completedToday && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-text">
                        {habit.title}
                      </div>
                      <div className="text-[10px] text-muted">
                        {formatSchedule(habit)}
                        {habit.goalType === 'numeric'
                          ? ` — ${habit.goalValue} ${habit.unit}`
                          : ''}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5">
                    <span className="tabular inline-flex items-center gap-0.5 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-bold text-accent">
                      <Zap className="h-2.5 w-2.5 fill-current" /> {streak.current}d
                    </span>
                    <button
                      type="button"
                      onClick={() => startEdit(habit)}
                      aria-label={`Edit ${habit.title}`}
                      title="Edit habit"
                      className={`rounded-lg p-1 transition ${
                        isEditing
                          ? 'bg-accent/15 text-accent'
                          : 'text-muted hover:bg-surface-2 hover:text-text'
                      }`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingId === habit.id) resetForm();
                        onArchiveHabit(habit.id);
                      }}
                      aria-label={`Archive ${habit.title}`}
                      title="Archive habit"
                      className="rounded-lg p-1 text-muted hover:bg-surface-2 hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </SpotlightCard>

        <SpotlightCard className="p-5 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">{editingId ? 'Edit Habit' : 'Add Habit'}</h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-muted transition hover:bg-surface-2 hover:text-text"
              >
                <X className="h-3 w-3" /> Cancel
              </button>
            )}
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <input
              ref={titleInputRef}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Stretch after waking"
              className="input-field text-xs"
            />
            <select
              value={scheduleType}
              onChange={(e) => setScheduleType(e.target.value as HabitScheduleType)}
              className="input-field text-xs"
            >
              <option value="daily">Every day</option>
              <option value="weekdays">Weekdays (Mon–Fri)</option>
              <option value="weekly_target">Weekly target</option>
            </select>
            {scheduleType === 'weekly_target' && (
              <label className="flex items-center justify-between gap-2 text-xs text-muted">
                <span>Days per week</span>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={weeklyTarget}
                  onChange={(e) => setWeeklyTarget(e.target.value)}
                  className="input-field w-20 text-xs"
                />
              </label>
            )}
            <select
              value={goalType}
              onChange={(e) => setGoalType(e.target.value as 'boolean' | 'numeric')}
              className="input-field text-xs"
            >
              <option value="boolean">Done / not done</option>
              <option value="numeric">Numeric target (pages, min...)</option>
            </select>
            {goalType === 'numeric' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  value={goalValue}
                  onChange={(e) => setGoalValue(e.target.value)}
                  className="input-field text-xs"
                />
                <input
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="pages / min"
                  className="input-field text-xs"
                />
              </div>
            )}
            <button type="submit" className="btn-primary text-xs">
              {editingId ? (
                <>
                  <Check className="h-4 w-4" /> Save Changes
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" /> Create Habit
                </>
              )}
            </button>
          </form>
        </SpotlightCard>
      </section>
    </div>
  );
}
