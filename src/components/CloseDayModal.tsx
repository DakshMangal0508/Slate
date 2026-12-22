import { Flame, MoonStar, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatLongDate } from '../lib/date';
import type { DailyJournal, DayPillarStatus } from '../types/planner';
import { ProgressMorphButton } from './MicroInteractions';

interface CloseDayModalProps {
  open: boolean;
  dateStr: string;
  journal: DailyJournal | undefined;
  pillars: DayPillarStatus;
  dayClosedStreak: number;
  onClose: () => void;
  onSaveAndClose: (patch: Partial<DailyJournal>) => void;
}

const MOODS = [
  { value: 1, label: 'Drained', emoji: '😔' },
  { value: 2, label: 'Low', emoji: '😕' },
  { value: 3, label: 'Okay', emoji: '😐' },
  { value: 4, label: 'Good', emoji: '🙂' },
  { value: 5, label: 'Great', emoji: '😄' },
];

export function CloseDayModal({
  open,
  dateStr,
  journal,
  pillars,
  dayClosedStreak,
  onClose,
  onSaveAndClose,
}: CloseDayModalProps) {
  const [wins, setWins] = useState(journal?.eveningWins ?? '');
  const [blockers, setBlockers] = useState(journal?.eveningBlockers ?? '');
  const [gratitude, setGratitude] = useState(journal?.gratitude ?? '');
  const [mood, setMood] = useState<number>(journal?.mood ?? 4);

  useEffect(() => {
    if (!open) return;
    setWins(journal?.eveningWins ?? '');
    setBlockers(journal?.eveningBlockers ?? '');
    setGratitude(journal?.gratitude ?? '');
    setMood(journal?.mood ?? 4);
  }, [open, dateStr, journal]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveAndClose({
      eveningWins: wins.trim(),
      eveningBlockers: blockers.trim(),
      gratitude: gratitude.trim(),
      mood,
      dayClosedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm">
      <div className="theme-card w-full max-w-lg p-6 shadow-soft">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2 text-accent">
              <MoonStar className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Evening Ritual
              </span>
            </div>
            <h2 className="mt-1 font-serif text-xl font-semibold">
              Close {formatLongDate(dateStr)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:bg-surface-2 hover:text-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex items-center justify-between rounded-xl bg-bg px-3.5 py-2.5 text-xs">
          <span>
            Today&apos;s pillars: <strong>{pillars.pillarsCompleted}/4</strong>
          </span>
          <span className="flex items-center gap-1 font-semibold text-accent">
            <Flame className="h-3.5 w-3.5" /> {dayClosedStreak}d streak
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              How did today feel?
            </label>
            <div className="flex items-center gap-2">
              {MOODS.map((m) => (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMood(m.value)}
                  className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl border py-2 text-xs transition ${
                    mood === m.value
                      ? 'border-accent bg-accent-soft text-text'
                      : 'border-border bg-bg text-muted hover:border-accent/40'
                  }`}
                >
                  <span className="text-lg">{m.emoji}</span>
                  <span className="text-[10px]">{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Wins (even small ones count)
            </label>
            <textarea
              rows={2}
              value={wins}
              onChange={(e) => setWins(e.target.value)}
              placeholder="Finished the hard task, stayed hydrated, took a real break..."
              className="input-field text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              Anything that got in the way?
            </label>
            <textarea
              rows={2}
              value={blockers}
              onChange={(e) => setBlockers(e.target.value)}
              placeholder="Late meetings, context switching..."
              className="input-field text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">Gratitude</label>
            <input
              value={gratitude}
              onChange={(e) => setGratitude(e.target.value)}
              placeholder="One good moment from today..."
              className="input-field text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost text-xs">
              Cancel
            </button>
            <ProgressMorphButton
              label="Save & Close Day"
              doneLabel="Day Closed"
              icon={<MoonStar className="h-3.5 w-3.5" />}
              durationMs={450}
              className="btn-primary text-xs"
              onAction={() => {
                onSaveAndClose({
                  eveningWins: wins.trim(),
                  eveningBlockers: blockers.trim(),
                  gratitude: gratitude.trim(),
                  mood,
                  dayClosedAt: new Date().toISOString(),
                });
                window.setTimeout(onClose, 380);
              }}
            />
          </div>
        </form>
      </div>
    </div>
  );
}
