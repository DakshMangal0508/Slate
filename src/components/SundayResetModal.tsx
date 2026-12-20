import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  CalendarArrowUp,
  CheckCircle2,
  Droplets,
  Flame,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { addDays, formatShortDate } from '../lib/date';
import type { PlannerState } from '../types/planner';
import { PillGlideGroup, ProgressMorphButton } from './MicroInteractions';

interface SundayResetModalProps {
  open: boolean;
  state: PlannerState;
  logicalToday: string;
  onClose: () => void;
  onMoveTaskToDate: (taskId: string, date: string) => void;
  onDropTask: (taskId: string) => void;
  onAddNextWeekPriority: (title: string) => void;
  onFinishReview: (northStar: string) => void;
}

/**
 * Guided 3-step Sunday Reset / Weekly Review ritual:
 *  Step 1: Celebrate this week's real numbers & wins
 *  Step 2: Triage unfinished tasks (Today / Tomorrow / Drop)
 *  Step 3: Lock next week's North Star & add up to 3 priorities
 */
export function SundayResetModal({
  open,
  state,
  logicalToday,
  onClose,
  onMoveTaskToDate,
  onDropTask,
  onAddNextWeekPriority,
  onFinishReview,
}: SundayResetModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [northStar, setNorthStar] = useState('');
  const [p1, setP1] = useState('');
  const [p2, setP2] = useState('');
  const [p3, setP3] = useState('');

  if (!open) return null;

  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(logicalToday, -i));
  const tomorrow = addDays(logicalToday, 1);

  const tasksShipped = state.tasks.filter(
    (t) => !t.deletedAt && t.status === 'done' && t.scheduledDate && weekDates.includes(t.scheduledDate)
  ).length;
  const focusHrs = (
    state.timeBlocks
      .filter((b) => !b.deletedAt && b.isFocusBlock && weekDates.includes(b.localDate))
      .reduce((s, b) => s + b.durationMin, 0) / 60
  ).toFixed(1);
  const waterL = (
    state.waterLogs
      .filter((w) => !w.deletedAt && weekDates.includes(w.localDate))
      .reduce((s, w) => s + w.amountMl, 0) / 1000
  ).toFixed(1);
  const sleepEntries = state.journals.filter(
    (j) => weekDates.includes(j.localDate) && j.sleepHours
  );
  const avgSleep = sleepEntries.length
    ? (
        sleepEntries.reduce((s, j) => s + (j.sleepHours ?? 0), 0) / sleepEntries.length
      ).toFixed(1)
    : '—';

  const recentWins = state.journals
    .filter((j) => weekDates.includes(j.localDate) && j.eveningWins?.trim())
    .sort((a, b) => b.localDate.localeCompare(a.localDate))
    .slice(0, 3);

  const openLeftovers = state.tasks.filter(
    (t) =>
      !t.deletedAt &&
      t.status === 'todo' &&
      t.scheduledDate !== null &&
      t.scheduledDate <= logicalToday
  );

  const handleComplete = () => {
    [p1, p2, p3]
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((title) => onAddNextWeekPriority(title));
    onFinishReview(northStar.trim());
    setStep(1);
    setP1('');
    setP2('');
    setP3('');
    window.setTimeout(onClose, 550);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 8 }}
        transition={{ type: 'spring', stiffness: 420, damping: 30 }}
        className="bento-card flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden p-6 shadow-2xl"
      >
        {/* Header */}
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent">
              <Sparkles className="h-3.5 w-3.5" /> Sunday Reset
            </div>
            <h2 className="mt-0.5 font-serif text-2xl font-semibold">
              Weekly Review Ritual
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-muted hover:bg-surface-2 hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step glide bar */}
        <PillGlideGroup
          id="sunday-reset-step"
          value={step}
          onChange={setStep}
          className="mb-5 w-full rounded-full"
          options={[
            { value: 1, label: '1 · Week Wins' },
            { value: 2, label: `2 · Triage (${openLeftovers.length})` },
            { value: 3, label: '3 · Next Week' },
          ]}
        />

        {/* Step body */}
        <div className="min-h-[260px] flex-1 overflow-y-auto pr-1">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step-1"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="surface-well rounded-2xl p-3 text-center">
                    <CheckCircle2 className="mx-auto mb-1 h-4 w-4 text-success" />
                    <div className="tabular text-xl font-bold">{tasksShipped}</div>
                    <div className="text-[10px] text-muted">Tasks done</div>
                  </div>
                  <div className="surface-well rounded-2xl p-3 text-center">
                    <Flame className="mx-auto mb-1 h-4 w-4 text-accent" />
                    <div className="tabular text-xl font-bold">{focusHrs}h</div>
                    <div className="text-[10px] text-muted">Focus time</div>
                  </div>
                  <div className="surface-well rounded-2xl p-3 text-center">
                    <Droplets className="mx-auto mb-1 h-4 w-4 text-water" />
                    <div className="tabular text-xl font-bold">{waterL}L</div>
                    <div className="text-[10px] text-muted">Hydration</div>
                  </div>
                  <div className="surface-well rounded-2xl p-3 text-center">
                    <Star className="mx-auto mb-1 h-4 w-4 text-warn" />
                    <div className="tabular text-xl font-bold">{avgSleep}h</div>
                    <div className="text-[10px] text-muted">Avg sleep</div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                    Highlights from the last 7 days
                  </div>
                  {recentWins.length === 0 ? (
                    <p className="surface-well rounded-2xl p-4 text-xs text-muted">
                      Close a few evenings with wins inside Journal and they&apos;ll appear here automatically.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {recentWins.map((j) => (
                        <div key={j.id} className="surface-well rounded-xl px-3.5 py-2.5 text-xs">
                          <span className="tabular font-semibold text-accent">
                            {formatShortDate(j.localDate)}
                          </span>
                          <p className="mt-0.5 text-text">{j.eveningWins}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.2 }}
                className="space-y-2.5"
              >
                <p className="text-xs text-muted">
                  Clear mental clutter before the new week starts. Move what still matters, let go of the rest.
                </p>
                {openLeftovers.length === 0 ? (
                  <div className="surface-well rounded-2xl py-12 text-center text-sm text-success">
                    Inbox zero! Nothing left to triage.
                  </div>
                ) : (
                  openLeftovers.map((task) => (
                    <div
                      key={task.id}
                      className="surface-well flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium text-text">{task.title}</div>
                        <div className="text-[10px] text-muted">
                          {task.scheduledDate ? formatShortDate(task.scheduledDate) : 'Inbox'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onMoveTaskToDate(task.id, tomorrow)}
                          className="inline-flex items-center gap-1 rounded-lg bg-accent-soft px-2.5 py-1 text-[10px] font-semibold text-accent hover:brightness-110"
                        >
                          <CalendarArrowUp className="h-3 w-3" /> Tomorrow
                        </button>
                        <button
                          type="button"
                          onClick={() => onDropTask(task.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-danger/15 px-2 py-1 text-[10px] font-semibold text-danger hover:bg-danger/25"
                          title="Drop task"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step-3"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.2 }}
                className="space-y-4"
              >
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted">
                    One calm intention for next week
                  </label>
                  <input
                    value={northStar}
                    onChange={(e) => setNorthStar(e.target.value)}
                    placeholder="What would make this coming week feel spacious?"
                    className="input-field text-xs"
                  />
                </div>
                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Pin next week&apos;s Top 3 (added to tomorrow)
                  </div>
                  {[
                    { val: p1, set: setP1, placeholder: 'Priority #1...' },
                    { val: p2, set: setP2, placeholder: 'Priority #2...' },
                    { val: p3, set: setP3, placeholder: 'Priority #3...' },
                  ].map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-bold text-accent">
                        {idx + 1}
                      </span>
                      <input
                        value={item.val}
                        onChange={(e) => item.set(e.target.value)}
                        placeholder={item.placeholder}
                        className="input-field py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Footer controls */}
        <div className="mt-5 flex items-center justify-between border-t border-border/50 pt-4">
          <button
            type="button"
            onClick={() => (step === 1 ? onClose() : setStep((s) => (s - 1) as 1 | 2 | 3))}
            className="btn-ghost text-xs"
          >
            {step === 1 ? 'Later' : 'Back'}
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
              className="btn-primary text-xs"
            >
              Next step <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <ProgressMorphButton
              label="Complete Sunday Reset"
              doneLabel="Week Ready!"
              icon={<Sparkles className="h-3.5 w-3.5" />}
              onAction={handleComplete}
              className="btn-primary text-xs"
            />
          )}
        </div>
      </motion.div>
    </div>
  );
}
